import { useMemo, useState } from 'react'
import { convertDraft, draftShapes, draftSummary } from './draftView'
import { defaultFrame } from './previewFrame'
import { useCalibrationLine } from './useCalibrationLine'
import { warningLine } from './warningLines'
import type { FlowState } from './flow'

type ResultState = Extract<FlowState, { step: 'result' }>

/** How the draft is shown: over the picture, the picture alone, or the draft alone. */
export type ShowMode = 'both' | 'picture' | 'draft'

/**
 * Step 4: the draft converted (again with the person's scale once they set it), what to draw
 * over the picture, the warnings as lines, and the calibration when the scale is not known.
 * Browser only.
 */
export function useDraftCheck(
  state: ResultState,
  onScale: (mmPerPixel: number) => void,
) {
  const { result, scaleRefused } = useMemo(
    () => convertDraft(state.draft, state.sheet, state.mmPerPixel),
    [state.draft, state.sheet, state.mmPerPixel],
  )
  const [show, setShow] = useState<ShowMode>('both')
  const [pointedRoom, setPointedRoom] = useState<string | null>(null)
  const calibration = useCalibrationLine(state.sheet, onScale)
  const ok = result.status === 'ok' ? result : null
  const shapes = useMemo(
    () => (ok ? draftShapes(ok.plan, ok.mmPerPixel) : null),
    [ok],
  )
  const frame = useMemo(
    () =>
      defaultFrame(state.sheet, shapes, ok?.scaleKnown ? ok.mmPerPixel : null),
    [state.sheet, shapes, ok],
  )
  return {
    result,
    /** The scale the person set was not plausible for a flat: the draft keeps its own. */
    scaleRefused,
    needsScale: ok !== null && !ok.scaleKnown,
    shapes,
    /** The view the preview opens with: the draft with a margin. */
    frame,
    summary: ok ? draftSummary(ok.plan) : null,
    lines: ok ? ok.warnings.map(warningLine) : [],
    show,
    setShow,
    pointedRoom,
    setPointedRoom,
    calibration,
  }
}

export type DraftCheck = ReturnType<typeof useDraftCheck>
