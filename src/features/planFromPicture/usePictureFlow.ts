import { useEffect, useReducer, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { AI_ACCESS_QUERY_KEY } from '#/features/aiAccess/remote'
import { track } from '#/features/events/track'
import { browserStorage } from '#/features/projects/browserStorage'
import { m } from '#/paraglide/messages'
import { cutTiles, decodePicture, drawPrepared, headOf } from './canvasPicture'
import { MAX_FILE_BYTES, sniffFileKind } from './fileKind'
import { START, flowReducer, heldPicture } from './flow'
import { keptPicturesOf, keptTurns } from './keptPictures'
import { drawPage, openPdf } from './pdfPages'
import { chooseErrorOf, releaseCanvas, releasePicture } from './release'
import {
  DraftsUnreachableError,
  PLAN_DRAFTS_QUERY_KEY,
  planDraftsOf,
} from './remote'
import { useReadingPoll } from './useReadingPoll'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { FlowState, SheetPicture } from './flow'
import type { Crop } from './prepare'

/** Where the page was opened for: an empty project to fill, and a reading to come back to. */
export interface FlowTarget {
  ownerId: string
  /** An empty project the draft is meant for; undefined for a new project. */
  into?: string
  /** A reading started earlier (`?draft=`), followed or shown when the page opens. */
  resume?: string
}

/**
 * The steps of "Plan from a picture" on the guided page: choosing a file (and a PDF's page),
 * preparing the picture, sending it, following the reading and coming back to it. The draft
 * itself is checked and used by `useDraftResult`. Browser only.
 */
export function usePictureFlow(target: FlowTarget) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [resumeId] = useState(target.resume)
  const [state, dispatch] = useReducer(
    flowReducer,
    resumeId === undefined ? START : ({ step: 'resuming' } satisfies FlowState),
  )
  const [projectName, setProjectName] = useState<string>(
    m.projects_default_name(),
  )
  const [into, setInto] = useState(target.into ?? null)
  /** A page being drawn, or the tiles being cut: the button that started it waits. */
  const [isBusy, setIsBusy] = useState(false)
  const pdf = useRef<PDFDocumentProxy | null>(null)
  const closePdf = useRef<(() => Promise<void>) | null>(null)
  const sending = useRef<AbortController | null>(null)
  const urls = useRef<string[]>([])
  const kept = keptPicturesOf(browserStorage().database, target.ownerId)
  const remote = planDraftsOf(target.ownerId)

  const sheetOf = (picture: Omit<SheetPicture, 'url'>): SheetPicture => {
    const url = URL.createObjectURL(
      new Blob([picture.data], { type: picture.type }),
    )
    urls.current.push(url)
    return { ...picture, url }
  }
  // The pictures shown on the page are let go of with it.
  useEffect(
    () => () => {
      for (const url of urls.current) URL.revokeObjectURL(url)
      void closePdf.current?.()
    },
    [],
  )

  /** The address names the reading, so a reload or a closed tab comes back to it. */
  const showInAddress = (draft: string | undefined) =>
    void navigate({
      to: '/projects/new',
      search: { into: into ?? undefined, draft },
      replace: true,
    })

  // A reading started earlier: its picture is in this browser, or there is nothing to show.
  useEffect(() => {
    if (resumeId === undefined) return
    let isCurrent = true
    void kept
      .get(resumeId)
      .catch(() => null)
      .then((record) => {
        if (!isCurrent) return
        if (!record) return dispatch({ type: 'gone' })
        setProjectName(record.projectName)
        setInto(record.into)
        dispatch({
          type: 'resumed',
          id: record.id,
          sheet: sheetOf(record),
          startedAt: record.keptAt,
          turns: keptTurns(record.turns),
        })
      })
    return () => {
      isCurrent = false
    }
    // Once, for the reading the page was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeId])

  // The doors turned are kept beside the picture, so a reload loses none of them.
  const turned = state.step === 'result' ? state.turns : null
  useEffect(() => {
    if (state.step !== 'result' || Object.keys(state.turns).length === 0) return
    void kept.keepTurns(state.id, state.turns).catch(() => {})
    // Only a turn writes: `kept` is made anew at every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turned])

  const reading = useReadingPoll(state, dispatch, remote)

  // The decoded picture is let go of as soon as the page no longer needs it (another file, the
  // reading started, the page left), and so is the PDF once a reading has started.
  const held = heldPicture(state)
  useEffect(() => {
    if (!held) return
    return () => releasePicture(held)
  }, [held])
  const hasStarted = state.step === 'reading' || state.step === 'result'
  useEffect(() => {
    if (!hasStarted) return
    void closePdf.current?.()
    closePdf.current = null
    pdf.current = null
  }, [hasStarted])

  const drawPdfPage = async (page: number) => {
    if (!pdf.current || isBusy) return
    setIsBusy(true)
    try {
      const { canvas, incomplete } = await drawPage(pdf.current, page)
      dispatch({
        type: 'page-ready',
        picture: {
          name: state.step === 'pages' ? state.pdf.name : '',
          bytes: state.step === 'pages' ? state.pdf.bytes : 0,
          width: canvas.width,
          height: canvas.height,
          image: canvas,
          incomplete,
        },
      })
    } catch (error) {
      dispatch({ type: 'choose-failed', error: chooseErrorOf(error) })
    } finally {
      setIsBusy(false)
    }
  }

  return {
    state,
    isBusy,
    reading,
    projectName,
    setProjectName,
    into,

    chooseFile: async (file: File) => {
      if (file.size > MAX_FILE_BYTES)
        return dispatch({ type: 'choose-failed', error: 'too-large' })
      dispatch({ type: 'opening' })
      track('start_picture')
      try {
        const kind = sniffFileKind(await headOf(file))
        if (kind === null)
          return dispatch({ type: 'choose-failed', error: 'type' })
        if (kind !== 'pdf')
          return dispatch({
            type: 'chose-picture',
            picture: await decodePicture(file),
          })
        const opened = await openPdf(await file.arrayBuffer())
        if (!opened.ok)
          return dispatch({ type: 'choose-failed', error: opened.reason })
        void closePdf.current?.()
        pdf.current = opened.document
        closePdf.current = opened.close
        const source = {
          name: file.name,
          bytes: file.size,
          pageCount: opened.pages,
        }
        dispatch({ type: 'chose-pdf', pdf: source })
        // One page: nothing to pick.
        if (opened.pages === 1) {
          const { canvas, incomplete } = await drawPage(opened.document, 1)
          dispatch({
            type: 'page-ready',
            picture: {
              ...source,
              width: canvas.width,
              height: canvas.height,
              image: canvas,
              incomplete,
            },
          })
        }
      } catch (error) {
        dispatch({ type: 'choose-failed', error: chooseErrorOf(error) })
      }
    },
    pdfDocument: () => pdf.current,
    pickPage: (page: number) => dispatch({ type: 'pick-page', page }),
    continueWithPage: () => {
      if (state.step === 'pages') void drawPdfPage(state.page)
    },
    backToPages: () => dispatch({ type: 'back-to-pages' }),

    turn: (by: 1 | -1) => dispatch({ type: 'turn', by }),
    setCrop: (crop: Crop) => dispatch({ type: 'crop', crop }),
    toggleCrop: () => dispatch({ type: 'toggle-crop' }),
    resetCrop: () => dispatch({ type: 'reset-crop' }),

    /** Sends the prepared picture; until the server answers it can be cancelled, and nothing counts. */
    send: async () => {
      // A page with a picture pdf.js could not draw is never sent: it may have no plan on it.
      if (state.step !== 'prepare' || isBusy || state.picture.incomplete) return
      const controller = new AbortController()
      sending.current = controller
      // Read at each step: "Cancel" may come while the page waits.
      const isCancelled = () => controller.signal.aborted
      setIsBusy(true)
      let cut: Awaited<ReturnType<typeof cutTiles>>
      try {
        const prepared = drawPrepared(state)
        try {
          cut = await cutTiles(prepared, state.picture.name)
        } finally {
          releaseCanvas(prepared)
        }
      } catch (error) {
        return dispatch({ type: 'choose-failed', error: chooseErrorOf(error) })
      } finally {
        setIsBusy(false)
      }
      if (isCancelled()) return
      const sheet = sheetOf(cut.sheet)
      dispatch({ type: 'send', sheet, now: Date.now() })
      try {
        const answer = await remote.start(cut.body, controller.signal)
        if (isCancelled()) return
        if (!answer.ok) {
          dispatch({ type: 'refused', reason: answer.reason })
          return
        }
        await kept
          .keep({
            id: answer.id,
            data: cut.sheet.data,
            type: cut.sheet.type,
            name: cut.sheet.name,
            width: cut.sheet.width,
            height: cut.sheet.height,
            projectName,
            into,
          })
          .catch(() => {})
        dispatch({ type: 'started', id: answer.id, now: Date.now() })
        showInAddress(answer.id)
      } catch (error) {
        if (isCancelled()) return
        dispatch({
          type: 'refused',
          reason:
            error instanceof DraftsUnreachableError
              ? 'not-sent'
              : 'unavailable',
        })
      } finally {
        sending.current = null
        // The attempts left changed (or may have): the cards ask again.
        void queryClient.invalidateQueries({
          queryKey: AI_ACCESS_QUERY_KEY(target.ownerId),
        })
        void queryClient.invalidateQueries({
          queryKey: PLAN_DRAFTS_QUERY_KEY(target.ownerId),
        })
      }
    },
    cancelSend: () => {
      sending.current?.abort()
      sending.current = null
      dispatch({ type: 'cancel-send' })
    },

    /** Leaves the reading: it goes on and counts, but this browser no longer offers it. */
    stop: () => {
      if (state.step === 'reading') void kept.remove(state.id).catch(() => {})
      dispatch({ type: 'restart' })
      showInAddress(undefined)
    },
    restart: () => {
      dispatch({ type: 'restart' })
      showInAddress(undefined)
    },
    /** Another attempt at the same picture: the same preparation, or the sheet that was read. */
    /** Reads the same picture again: as prepared when it was not sent, else the sheet as sent. */
    tryAgain: async () => {
      // A new attempt is not the reading the address named.
      showInAddress(undefined)
      if (state.step === 'refused' && state.back)
        return dispatch({ type: 'try-again', back: state.back })
      if (state.step !== 'result' && state.step !== 'failed')
        return dispatch({ type: 'restart' })
      try {
        const image = await createImageBitmap(
          new Blob([state.sheet.data], { type: state.sheet.type }),
        )
        dispatch({
          type: 'chose-picture',
          picture: {
            name: state.sheet.name,
            bytes: state.sheet.data.byteLength,
            width: image.width,
            height: image.height,
            image,
          },
        })
      } catch (error) {
        dispatch({ type: 'choose-failed', error: chooseErrorOf(error) })
      }
    },
    calibrated: (mmPerPixel: number) =>
      dispatch({ type: 'calibrated', mmPerPixel }),
    turnDoor: (index: number) => dispatch({ type: 'turn-door', index }),
    forget: (id: string) => kept.remove(id).catch(() => {}),
  }
}

export type PictureFlow = ReturnType<typeof usePictureFlow>
