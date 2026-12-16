// The keys of the plan itself, when it has the focus: arrows, zoom, Enter, and the menu key.
// (Shortcuts that work anywhere on the page are in `keyboard/shortcuts.ts`.)
import { mmToPx, openingHostLine, pxToMm, vec } from '#/domain'
import { pickGridSteps } from './grid'
import { movableOf, selectionAnchor } from './picking'
import { nextRoomName, snapPoint } from './placement'
import type { Point } from '#/domain'
import type { EditorState } from '../state/editorStore'

const KEY_PAN_STEP_PX = 40
const KEY_PAN_FAST_STEP_PX = 200
const KEY_ZOOM_FACTOR = 1.25
/** Size of the room added from the keyboard, in millimetres. */
const DEFAULT_ROOM = { width: 4000, depth: 3000 }
/** Length of the free wall added from the keyboard, in millimetres. */
const DEFAULT_WALL_LENGTH = 3000

/** Arrows move the selection, else an unlocked plan image, by one grid step (ten with Shift); otherwise they pan. */
function arrow(state: EditorState, dx: number, dy: number, isFast: boolean) {
  const step = pickGridSteps(state.viewport.scale).minor * (isFast ? 10 : 1)
  const movable = state.selection && movableOf(state, state.selection)
  const opening =
    state.selection?.kind === 'opening'
      ? state.plan.openings.find((entry) => entry.id === state.selection?.id)
      : undefined
  if (opening) {
    // A door or window moves along its wall: the arrow that points along the wall pushes it.
    const line = openingHostLine(state.plan, opening.host)
    const along = line
      ? Math.sign(vec.dot({ x: dx, y: dy }, line.direction))
      : 0
    if (along !== 0) state.nudgeOpening(opening.id, along * step)
  } else if (movable) {
    movable.move({ x: dx * step, y: dy * step })
  } else if (state.plan.underlay && !state.plan.underlay.locked) {
    // An unlocked plan image is being positioned: arrows nudge it.
    state.moveUnderlay({ x: dx * step, y: dy * step })
  } else {
    const panStep = isFast ? KEY_PAN_FAST_STEP_PX : KEY_PAN_STEP_PX
    state.panBy(-dx * panStep, -dy * panStep)
  }
}

/** Enter adds what the current tool draws, in the middle of the view. False when the tool adds nothing. */
function addWithEnter(state: EditorState): boolean {
  if (state.tool === 'polygon') {
    state.finishDraftPolygon(nextRoomName(state))
    return true
  }
  // A shape that is open ends where the pointer has it.
  if (state.draftWall) {
    const { a, b } = state.draftWall
    return state.addWall(a, b, nextRoomName(state)) !== null
  }
  if (state.draftRect) {
    const { a, b } = state.draftRect
    return state.addRectRoom(a, b, nextRoomName(state)) !== null
  }
  if (!state.canvasSize) return false
  const centre = pxToMm(
    { x: state.canvasSize.width / 2, y: state.canvasSize.height / 2 },
    state.viewport,
  )
  if (state.tool === 'column') {
    state.addStructure(snapPoint(state, centre, false))
    return true
  }
  if (state.tool === 'door' || state.tool === 'window') {
    // No pointer: the wall nearest to the middle of the view gets the opening.
    state.placeOpening(centre, Infinity, true)
    return true
  }
  if (state.tool === 'wall') {
    const start = snapPoint(
      state,
      { x: centre.x - DEFAULT_WALL_LENGTH / 2, y: centre.y },
      false,
    )
    state.addWall(start, { x: start.x + DEFAULT_WALL_LENGTH, y: start.y })
    return true
  }
  if (state.tool !== 'rect') return false
  const corner = snapPoint(
    state,
    {
      x: centre.x - DEFAULT_ROOM.width / 2,
      y: centre.y - DEFAULT_ROOM.depth / 2,
    },
    false,
  )
  state.addRectRoom(
    corner,
    { x: corner.x + DEFAULT_ROOM.width, y: corner.y + DEFAULT_ROOM.depth },
    nextRoomName(state),
  )
  return true
}

export type CanvasKeyResult =
  /** Not a key of the canvas: the browser does what it does. */
  | { kind: 'ignored' }
  | { kind: 'handled' }
  /** The context menu of the selection is to be opened at this point of the canvas (pixels). */
  | { kind: 'menu'; at: Point }

/** Acts on a key pressed while the plan has the focus. */
export function runCanvasKey(
  event: { key: string; shiftKey: boolean },
  state: EditorState,
): CanvasKeyResult {
  const handled: CanvasKeyResult = { kind: 'handled' }
  const ignored: CanvasKeyResult = { kind: 'ignored' }
  switch (event.key) {
    case 'ContextMenu':
    case 'F10': {
      // The menu key, or Shift+F10: the browser's own shortcut is not there on every system,
      // so the menu for the selection is opened by us, at the selected thing.
      if (event.key === 'F10' && !event.shiftKey) return ignored
      const anchor = selectionAnchor(state)
      return anchor
        ? { kind: 'menu', at: mmToPx(anchor, state.viewport) }
        : ignored
    }
    case 'ArrowLeft':
      arrow(state, -1, 0, event.shiftKey)
      return handled
    case 'ArrowRight':
      arrow(state, 1, 0, event.shiftKey)
      return handled
    case 'ArrowUp':
      arrow(state, 0, -1, event.shiftKey)
      return handled
    case 'ArrowDown':
      arrow(state, 0, 1, event.shiftKey)
      return handled
    case '+':
    case '=':
      state.zoomBy(KEY_ZOOM_FACTOR)
      return handled
    case '-':
    case '_':
      state.zoomBy(1 / KEY_ZOOM_FACTOR)
      return handled
    case '0':
      state.resetView()
      return handled
    case 'Enter':
      return addWithEnter(state) ? handled : ignored
    default:
      return ignored
  }
}
