// Where a point that is being placed on the plan really goes: snapped to the grid and to what
// is already there, unless snapping is switched off (Alt).
import { mmToPx, pxToMm, tapeEndAt, vec } from '#/domain'
import { m } from '#/paraglide/messages'
import { SNAP_TOLERANCE_PX, snapInPlan } from './snapping'
import { wallEndAt } from './wallEnds'
import type { Point } from '#/domain'
import type { EditorState } from '../state/editorStore'

/** Clicking this close to the first corner of a polygon draft closes it. */
const CLOSE_POLYGON_DISTANCE_PX = 10

/** Snaps a plan point to other rooms' corners or the grid; with snapping off it is only rounded. */
export function snapPoint(
  state: EditorState,
  point: Point,
  snapOff: boolean,
  /** Points of what is being drawn: lining up with them keeps its walls square. */
  ownPoints: ReadonlyArray<Point> = [],
): Point {
  const offset = snapInPlan(state.plan, state.viewport, [point], {
    disabled: snapOff,
    ownPoints,
  })
  return vec.roundPoint(vec.add(point, offset))
}

/** An end of a free wall for a pointer position: on the grid, straightened, joined to the wall it reaches. */
export function wallEndFor(
  state: EditorState,
  start: Point | null,
  point: Point,
  snapOff: boolean,
): Point {
  if (snapOff) return vec.roundPoint(point)
  return wallEndAt(
    state.plan,
    state.viewport,
    start,
    snapPoint(state, point, false, start ? [start] : []),
    point,
  )
}

/**
 * Where the next corner of the polygon draft goes for a pointer position.
 * Near the first corner it is that corner, so the shape can be closed.
 */
export function polygonTargetAt(
  state: EditorState,
  canvasPoint: Point,
  snapOff: boolean,
): { point: Point; closes: boolean } {
  const first = state.draftPolygon?.points[0]
  const canClose =
    first !== undefined && (state.draftPolygon?.points.length ?? 0) >= 3
  if (
    canClose &&
    vec.distance(mmToPx(first, state.viewport), canvasPoint) <=
      CLOSE_POLYGON_DISTANCE_PX
  ) {
    return { point: first, closes: true }
  }
  return {
    // A new corner lines up with the corners already placed: tracing a plan gives square rooms.
    point: snapPoint(
      state,
      pxToMm(canvasPoint, state.viewport),
      snapOff,
      state.draftPolygon?.points,
    ),
    closes: false,
  }
}

/** An end of the tape measure for a pointer position: on the corner or the edge it is near. */
export function tapePointAt(
  state: EditorState,
  canvasPoint: Point,
  snapOff: boolean,
): Point {
  const point = pxToMm(canvasPoint, state.viewport)
  if (snapOff) return vec.roundPoint(point)
  const start = state.tape?.b === null ? state.tape.a : null
  return tapeEndAt(
    state.plan,
    start,
    point,
    SNAP_TOLERANCE_PX / state.viewport.scale,
  )
}

/** The name the next room gets. */
export function nextRoomName(state: EditorState): string {
  return m.editor_room_default_name({ number: state.roomsCreated + 1 })
}
