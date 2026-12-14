import { useMemo, useState } from 'react'
import { turnDoors } from '#/domain'
import { draftDoors } from './draftDoors'
import { convertDraft, draftShapes, draftSummary } from './draftView'
import { defaultFrame } from './previewFrame'
import { useCalibrationLine } from './useCalibrationLine'
import { warningLine } from './warningLines'
import type { FlowState } from './flow'

type ResultState = Extract<FlowState, { step: 'result' }>

/** How the draft is shown: over the picture, the picture alone, or the draft alone. */
export type ShowMode = 'both' | 'picture' | 'draft'

/**
 * Step 4: the draft converted (again with the person's scale once they set it) and its doors as
 * the person turned them, what to draw
 * over the picture, the warnings as lines, and the calibration when the scale is not known.
 * Browser only.
 */
export function useDraftCheck(
  state: ResultState,
  onScale: (mmPerPixel: number) => void,
) {
  const { result: converted, scaleRefused } = useMemo(
    () => convertDraft(state.draft, state.sheet, state.mmPerPixel),
    [state.draft, state.sheet, state.mmPerPixel],
  )
  // Turned after the conversion: the plan's rooms and openings keep their ids, so the view and the
  // focus stay where they are.
  const result = useMemo(
    () =>
      converted.status === 'ok' ? turnDoors(converted, state.turns) : converted,
    [converted, state.turns],
  )
  const [show, setShow] = useState<ShowMode>('both')
  const [pointedRoom, setPointedRoom] = useState<string | null>(null)
  const calibration = useCalibrationLine(state.sheet, onScale)
  const ok = result.status === 'ok' ? result : null
  // Neither depends on how the doors are turned.
  const before = converted.status === 'ok' ? converted : null
  const shapes = useMemo(
    () => (before ? draftShapes(before.plan, before.mmPerPixel) : null),
    [before],
  )
  const frame = useMemo(
    () =>
      defaultFrame(
        state.sheet,
        shapes,
        before?.scaleKnown ? before.mmPerPixel : null,
      ),
    [state.sheet, shapes, before],
  )
  const doors = useMemo(
    () => (ok ? draftDoors(ok.plan, ok.doors, ok.mmPerPixel) : []),
    [ok],
  )
  const needsScale = ok !== null && !ok.scaleKnown
  return {
    result,
    /** The scale the person set was not plausible for a flat: the draft keeps its own. */
    scaleRefused,
    needsScale,
    shapes,
    doors,
    /** "Click a door to turn it": until this draft's first turn, while a press would turn one. */
    showsTurnHint:
      !needsScale &&
      show !== 'picture' &&
      doors.length > 0 &&
      Object.keys(state.turns).length === 0,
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
