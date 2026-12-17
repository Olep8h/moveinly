// How a gesture ends where its pointer is lifted.
import { mmToPx, pxToMm, vec } from '#/domain'
import { CLICK_TOLERANCE_PX, HOST_REACH_PX } from './gesture'
import { pickBelow } from './picking'
import {
  nextRoomName,
  polygonTargetAt,
  snapPoint,
  tapePointAt,
  wallEndFor,
} from './placement'
import type { Point } from '#/domain'
import type { EditorState, Selection } from '../state/editorStore'
import type { Gesture } from './gesture'

/** Two presses this close in time and space are a double click. */
const DOUBLE_CLICK_MS = 500
const DOUBLE_CLICK_DISTANCE_PX = 6
/** The two marks of a scale measurement must be at least this far apart on screen. */
const MIN_CALIBRATION_LINE_PX = 20

/** How far from where a click was the snapped start of a shape can be, and it is still the first click. */
const FIRST_CLICK_PX = 16

/** When and where the last polygon corner was placed, to tell a double click from two clicks. */
export interface Placement {
  time: number
  at: Point
}

/**
 * A click where the shape starts: it stays open and follows the pointer until the second click,
 * so that its length can be typed, and a finger can tap both ends.
 */
const isFirstClick = (
  state: EditorState,
  gesture: { start: Point; pressedAt: Point },
  canvasPoint: Point,
): boolean =>
  vec.distance(gesture.pressedAt, canvasPoint) < CLICK_TOLERANCE_PX &&
  vec.distance(mmToPx(gesture.start, state.viewport), canvasPoint) <
    FIRST_CLICK_PX

/**
 * Ends a gesture where its pointer was lifted. Returns the placement of a polygon corner when
 * one was placed (see `Placement`), otherwise what was passed in.
 */
export function finishGesture(
  state: EditorState,
  gesture: Gesture,
  release: { canvasPoint: Point; altKey: boolean; timeStamp: number },
  lastPlacement: Placement | null,
): Placement | null {
  const { canvasPoint, altKey } = release
  if (gesture.kind === 'draw') {
    // The draft is gone if Escape or a tool change cancelled the drag.
    if (!state.draftRect) return lastPlacement
    if (isFirstClick(state, gesture, canvasPoint)) return lastPlacement
    const end = snapPoint(state, pxToMm(canvasPoint, state.viewport), altKey)
    // Too small to be a room: drop the draft, keep the tool.
    if (state.addRectRoom(gesture.start, end, nextRoomName(state)) === null) {
      state.setDraftRect(null)
    }
  } else if (gesture.kind === 'drawWall') {
    if (!state.draftWall) return lastPlacement
    if (isFirstClick(state, gesture, canvasPoint)) return lastPlacement
    // The same place the preview showed: a wall that almost reached another one joins it.
    const end = wallEndFor(
      state,
      gesture.start,
      pxToMm(canvasPoint, state.viewport),
      altKey,
    )
    // Too short to be a wall: drop the draft, keep the tool.
    if (state.addWall(gesture.start, end, nextRoomName(state), altKey) === null)
      state.setDraftWall(null)
  } else if (gesture.kind === 'place') {
    if (gesture.travelledPx >= CLICK_TOLERANCE_PX) return lastPlacement
    if (state.tool === 'calibrate') {
      // The second mark must be clearly apart from the first: a measurement a few pixels long
      // (a slightly moved double click) would give a wildly wrong scale.
      const { a, b } = state.calibration ?? { a: null, b: null }
      const isTooClose =
        a !== null &&
        b === null &&
        vec.distance(mmToPx(a, state.viewport), canvasPoint) <
          MIN_CALIBRATION_LINE_PX
      if (isTooClose) return lastPlacement
      // Marks on the image are free: snapping to the grid would spoil the measurement.
      state.addCalibrationPoint(pxToMm(canvasPoint, state.viewport))
      return lastPlacement
    }
    if (state.tool === 'tape') {
      state.addTapePoint(tapePointAt(state, canvasPoint, altKey))
      return lastPlacement
    }
    if (state.tool === 'column') {
      state.addStructure(
        snapPoint(state, pxToMm(canvasPoint, state.viewport), altKey),
      )
      return lastPlacement
    }
    if (state.tool === 'door' || state.tool === 'window') {
      state.placeOpening(
        pxToMm(canvasPoint, state.viewport),
        HOST_REACH_PX / state.viewport.scale,
      )
      return lastPlacement
    }
    if (state.tool !== 'polygon') return lastPlacement
    // The second click of a double click finishes the room (see `finishByDoubleClick`); it adds no corner.
    const isSecondClick =
      lastPlacement !== null &&
      release.timeStamp - lastPlacement.time <= DOUBLE_CLICK_MS &&
      vec.distance(lastPlacement.at, canvasPoint) <= DOUBLE_CLICK_DISTANCE_PX
    if (isSecondClick) return lastPlacement

    const target = polygonTargetAt(state, canvasPoint, altKey)
    if (target.closes) state.finishDraftPolygon(nextRoomName(state))
    else state.addDraftPolygonPoint(target.point)
    return { time: release.timeStamp, at: canvasPoint }
  } else if (
    gesture.kind === 'pan' &&
    gesture.tap !== undefined &&
    gesture.travelledPx < CLICK_TOLERANCE_PX
  ) {
    // The phone's tap: what was under the finger, or nothing.
    state.select(gesture.tap)
  } else if (
    // A click on empty space, or on the plan image, clears the selection.
    ((gesture.kind === 'pan' && gesture.deselectOnClick) ||
      gesture.kind === 'moveUnderlay') &&
    gesture.travelledPx < CLICK_TOLERANCE_PX
  ) {
    state.select(null)
  }
  return lastPlacement
}

/** Alt + click, without a drag: steps down to what lies under the thing that was selected. */
export function selectBelow(
  state: EditorState,
  canvasPoint: Point,
  selectedBefore: Selection | null,
): void {
  state.select(
    pickBelow(state, pxToMm(canvasPoint, state.viewport), selectedBefore),
  )
}
