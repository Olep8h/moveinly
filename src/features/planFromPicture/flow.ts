// The steps of "Plan from a picture" as one state machine: choose a file (and a PDF's page),
// prepare the picture, send it, follow the reading, check the draft. What a step holds is all
// that step needs, so a step can never show what belongs to another. Pure: the hook
// (`usePictureFlow`) does the browser's part and dispatches what happened.
import { FULL_CROP, turn, turnCrop } from './prepare'
import { turnedOnce } from '#/domain'
import type { Draft, DoorTurns } from '#/domain'
import type { Crop, QuarterTurns } from './prepare'
import type { DraftStatus, ReadingPhase, StartRefusal } from './remote'
import type { Size } from './tiles'

/** A picture as chosen (or a PDF's page as drawn), decoded and ready to draw. */
export interface SourcePicture extends Size {
  name: string
  /** The file's size in bytes, shown to the person. */
  bytes: number
  image: ImageBitmap | HTMLCanvasElement
  /**
   * A page of a PDF on which pdf.js could not draw every picture (pdfPages.ts): the plan may be
   * missing from it, so it is not read.
   */
  incomplete?: boolean
}

/** An opened PDF: its pages are drawn on demand. */
export interface PdfSource {
  name: string
  bytes: number
  pageCount: number
}

/** The whole sheet as sent: the frame of the draft, and the plan image once the draft is used. */
export interface SheetPicture extends Size {
  name: string
  /** JPEG bytes. */
  data: ArrayBuffer
  type: string
  /** An object URL of `data`, to show it. */
  url: string
}

/** Why a reading did not start: the server's answer, or the picture never got there. Nothing counted. */
export type RefusalReason = StartRefusal | 'not-sent'

/** `device`: the picture is readable, but too large for this device's canvas. */
export type ChooseError =
  'type' | 'password' | 'unreadable' | 'too-large' | 'device'

export interface PrepareState {
  step: 'prepare'
  picture: SourcePicture
  turns: QuarterTurns
  crop: Crop
  cropping: boolean
  /** The PDF and page it came from; null for a picture. */
  pdf: { source: PdfSource; page: number } | null
}

export interface ReadingProgress {
  phase: ReadingPhase
  rooms: number
  openings: number
}

export type FlowState =
  | { step: 'choose'; error: ChooseError | null }
  | { step: 'opening' }
  | { step: 'pages'; pdf: PdfSource; page: number }
  | PrepareState
  | {
      step: 'sending'
      sheet: SheetPicture
      back: PrepareState
      startedAt: number
    }
  | { step: 'refused'; reason: RefusalReason; back: PrepareState | null }
  | {
      step: 'reading'
      id: string
      sheet: SheetPicture
      startedAt: number
      progress: ReadingProgress
      /** Polls in a row that got no answer. */
      misses: number
      /** The doors turned before the page was loaded again; none for a new reading. */
      turns: DoorTurns
    }
  | {
      step: 'result'
      id: string
      sheet: SheetPicture
      draft: Draft
      attemptsLeft: number
      /** The scale the person set by calibrating; null while it is the draft's own. */
      mmPerPixel: number | null
      /** The doors the person turned. */
      turns: DoorTurns
    }
  | {
      step: 'failed'
      reason: 'unavailable' | 'failed'
      counted: boolean
      attemptsLeft: number
      /** The sheet as it was sent, for "Try again" (the decoded picture is let go of). */
      sheet: SheetPicture
    }
  /** The reading is not there any more (past 30 days), or its picture is not in this browser. */
  | { step: 'gone' }
  /** Following a reading, the page's session ended or another account signed in. */
  | { step: 'session'; reason: 'signed-out' | 'other-user'; id: string }
  /** Opening a reading started earlier: its kept picture is being read. */
  | { step: 'resuming' }

export type FlowEvent =
  | { type: 'opening' }
  | { type: 'choose-failed'; error: ChooseError }
  | { type: 'chose-picture'; picture: SourcePicture }
  | { type: 'chose-pdf'; pdf: PdfSource }
  | { type: 'pick-page'; page: number }
  | { type: 'page-ready'; picture: SourcePicture }
  | { type: 'back-to-pages' }
  | { type: 'turn'; by: 1 | -1 }
  | { type: 'crop'; crop: Crop }
  | { type: 'toggle-crop' }
  | { type: 'reset-crop' }
  | { type: 'send'; sheet: SheetPicture; now: number }
  | { type: 'cancel-send' }
  | { type: 'started'; id: string; now: number }
  | { type: 'refused'; reason: RefusalReason }
  | { type: 'polled'; status: DraftStatus }
  | { type: 'poll-missed' }
  | {
      type: 'resumed'
      id: string
      sheet: SheetPicture
      startedAt: number
      turns: DoorTurns
    }
  | { type: 'calibrated'; mmPerPixel: number }
  | { type: 'turn-door'; index: number }
  | { type: 'try-again'; back: PrepareState }
  | { type: 'gone' }
  | { type: 'restart' }

export const START: FlowState = { step: 'choose', error: null }

/** After this many polls in a row without an answer, the page says the connection is lost. */
export const OFFLINE_AFTER_MISSES = 3

const prepareOf = (
  picture: SourcePicture,
  pdf: PrepareState['pdf'],
): PrepareState => ({
  step: 'prepare',
  picture,
  turns: 0,
  crop: FULL_CROP,
  cropping: false,
  pdf,
})

export function flowReducer(state: FlowState, event: FlowEvent): FlowState {
  switch (event.type) {
    case 'restart':
      return START
    case 'opening':
      return { step: 'opening' }
    case 'choose-failed':
      return { step: 'choose', error: event.error }
    case 'chose-picture':
      return prepareOf(event.picture, null)
    case 'chose-pdf':
      return { step: 'pages', pdf: event.pdf, page: 1 }
    case 'gone':
      return { step: 'gone' }
    case 'try-again':
      return { ...event.back, step: 'prepare', cropping: false }
  }
  switch (state.step) {
    case 'pages':
      if (event.type === 'pick-page')
        return {
          ...state,
          page: Math.min(state.pdf.pageCount, Math.max(1, event.page)),
        }
      if (event.type === 'page-ready')
        return prepareOf(event.picture, { source: state.pdf, page: state.page })
      return state
    case 'prepare':
      switch (event.type) {
        case 'turn':
          return {
            ...state,
            turns: turn(state.turns, event.by),
            crop: turnCrop(state.crop, event.by),
          }
        case 'crop':
          return { ...state, crop: event.crop }
        case 'toggle-crop':
          return { ...state, cropping: !state.cropping }
        case 'reset-crop':
          return { ...state, crop: FULL_CROP }
        case 'back-to-pages':
          return state.pdf
            ? { step: 'pages', pdf: state.pdf.source, page: state.pdf.page }
            : state
        case 'send':
          return {
            step: 'sending',
            sheet: event.sheet,
            back: { ...state, cropping: false },
            startedAt: event.now,
          }
        default:
          return state
      }
    case 'sending':
      switch (event.type) {
        case 'cancel-send':
          return state.back
        case 'refused':
          return { step: 'refused', reason: event.reason, back: state.back }
        case 'started':
          return {
            step: 'reading',
            id: event.id,
            sheet: state.sheet,
            startedAt: event.now,
            progress: { phase: 'waiting', rooms: 0, openings: 0 },
            misses: 0,
            turns: {},
          }
        default:
          return state
      }
    case 'resuming':
      return event.type === 'resumed'
        ? {
            step: 'reading',
            id: event.id,
            sheet: event.sheet,
            startedAt: event.startedAt,
            progress: { phase: 'waiting', rooms: 0, openings: 0 },
            misses: 0,
            turns: event.turns,
          }
        : state
    case 'reading':
      if (event.type === 'poll-missed')
        return { ...state, misses: state.misses + 1 }
      if (event.type !== 'polled') return state
      switch (event.status.state) {
        case 'running':
          return {
            ...state,
            misses: 0,
            progress: {
              phase: event.status.phase,
              // The counts only grow: an answer that came late never takes a room back.
              rooms: Math.max(state.progress.rooms, event.status.rooms),
              openings: Math.max(
                state.progress.openings,
                event.status.openings,
              ),
            },
          }
        case 'done':
          return {
            step: 'result',
            id: state.id,
            sheet: state.sheet,
            draft: event.status.draft,
            attemptsLeft: event.status.attemptsLeft,
            mmPerPixel: null,
            turns: state.turns,
          }
        case 'failed':
          return {
            step: 'failed',
            reason: event.status.reason,
            counted: event.status.counted,
            attemptsLeft: event.status.attemptsLeft,
            sheet: state.sheet,
          }
        case 'gone':
          return { step: 'gone' }
        case 'session':
          return { step: 'session', reason: event.status.reason, id: state.id }
      }
      return state
    case 'result':
      switch (event.type) {
        case 'calibrated':
          return { ...state, mmPerPixel: event.mmPerPixel }
        case 'turn-door':
          return { ...state, turns: turnedOnce(state.turns, event.index) }
        default:
          return state
      }
    default:
      return state
  }
}

/** Which of the four named steps the page is on: Picture, Prepare, Read, Check. */
export function stepNumberOf(state: FlowState): 1 | 2 | 3 | 4 {
  switch (state.step) {
    case 'choose':
    case 'opening':
      return 1
    case 'pages':
    case 'prepare':
    case 'refused':
      return 2
    case 'sending':
    case 'reading':
    case 'resuming':
    case 'failed':
    case 'session':
      return 3
    case 'result':
    case 'gone':
      return 4
  }
}

/**
 * The decoded picture the page holds (a large one is tens of megabytes): only while it is being
 * prepared, sent, or was refused before it got anywhere. Once a reading has started, only the
 * sheet's JPEG bytes stay; "Try again" decodes those.
 */
export function heldPicture(state: FlowState): SourcePicture | null {
  switch (state.step) {
    case 'prepare':
      return state.picture
    case 'sending':
      return state.back.picture
    case 'refused':
      return state.back?.picture ?? null
    default:
      return null
  }
}

/** The reading is lost to the connection for now (the page keeps asking). */
export const isOffline = (state: FlowState): boolean =>
  state.step === 'reading' && state.misses >= OFFLINE_AFTER_MISSES
