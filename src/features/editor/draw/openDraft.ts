// The wall or the room being drawn, whichever tool draws it, and finishing it with a typed length.
import { MAX_EDGE_LENGTH_MM } from '../state/constants'
import { nextRoomName } from '../canvas/placement'
import { typedEnd } from './typedLength'
import type { Point } from '#/domain'
import type { EditorState } from '../state/types'

export interface OpenDraft {
  shape: 'line' | 'rect'
  /** The end that is placed, and the one that follows the pointer. */
  start: Point
  end: Point
}

type Drafts = Pick<EditorState, 'draftRect' | 'draftWall' | 'draftPolygon'>

export function openDraft(state: Drafts): OpenDraft | null {
  const { draftRect, draftWall, draftPolygon } = state
  if (draftRect) return { shape: 'rect', start: draftRect.a, end: draftRect.b }
  if (draftWall) return { shape: 'line', start: draftWall.a, end: draftWall.b }
  const start = draftPolygon?.points.at(-1)
  return start
    ? { shape: 'line', start, end: draftPolygon?.cursor ?? start }
    : null
}

/**
 * Finishes what is being drawn at the typed length, towards the pointer; by points it places the
 * next corner. False when the text is not a length, or the shape would be too small or too large.
 */
export function finishAtLength(state: EditorState, text: string): boolean {
  const draft = openDraft(state)
  if (!draft) return false
  const { shape, start } = draft
  const end = typedEnd(shape, start, draft.end, text)
  if (
    !end ||
    Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y)) >
      MAX_EDGE_LENGTH_MM
  )
    return false
  if (state.draftPolygon) {
    state.addDraftPolygonPoint(end)
    return true
  }
  const name = nextRoomName(state)
  return (
    (shape === 'rect'
      ? state.addRectRoom(start, end, name)
      : // Exact: the wall is as long as was typed, and nothing is assumed about its end.
        state.addWall(start, end, name, true)) !== null
  )
}
