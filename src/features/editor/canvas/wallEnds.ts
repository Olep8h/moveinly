// Where the ends of a free wall go while it is drawn or reshaped.
import {
  faceDirectionsAt,
  joinWallEnd,
  roundPoint,
  snapWallAngle,
  vec,
  wallFaces,
} from '#/domain'
import { middleWithin } from '../draw/faceMiddles'
import { SNAP_TOLERANCE_PX } from './snapping'
import type { PlanDocument, Point, Viewport } from '#/domain'

/** How close (in screen pixels) the end of a wall must come to a face to be joined to it. */
export const WALL_JOIN_REACH_PX = 8

/**
 * The end of a wall for a pointer position. `point` is that position snapped to the grid, `raw`
 * the position itself. The middle of a wall is caught first. The wall is straightened when it is nearly horizontal, vertical, diagonal,
 * or square to the wall it starts from. When the pointer itself comes within reach of the face
 * of another wall, the wall ends exactly on that face, so that the two join without a gap or an
 * overlap; a pointer further away leaves the end on the grid, so a wall can still stop a grid
 * step short of another. `start` is the other end of the wall, or null for its first point.
 * `excludeWallId` is the wall being reshaped.
 */
export function wallEndAt(
  plan: PlanDocument,
  viewport: Viewport,
  start: Point | null,
  point: Point,
  raw: Point = point,
  excludeWallId?: string,
): Point {
  const faces = wallFaces(plan, excludeWallId)
  const reach = WALL_JOIN_REACH_PX / viewport.scale
  const middle = middleWithin(faces, raw, reach)
  if (!start)
    return middle ?? roundPoint(joinWallEnd(faces, null, raw, reach) ?? point)
  const straight = snapWallAngle(
    start,
    point,
    SNAP_TOLERANCE_PX / viewport.scale,
    faceDirectionsAt(faces, start),
  )
  // A wall that is not being held straight goes to the middle of the wall it is pulled to.
  if (middle && vec.pointsEqual(straight, point)) return middle
  // How far the pointer itself has gone along the straightened wall.
  const direction = vec.normalize(vec.sub(straight, start))
  const pointer = vec.add(
    start,
    vec.scale(direction, vec.dot(vec.sub(raw, start), direction)),
  )
  return roundPoint(joinWallEnd(faces, start, pointer, reach) ?? straight)
}
