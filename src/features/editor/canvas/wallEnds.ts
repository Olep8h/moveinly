// Where the ends of a free wall go while it is drawn or reshaped.
import {
  faceDirectionsAt,
  joinWallEnd,
  roundPoint,
  snapWallAngle,
  wallFaces,
} from '#/domain'
import { SNAP_TOLERANCE_PX } from './snapping'
import type { PlanDocument, Point, Viewport } from '#/domain'

/** How close (in screen pixels) the end of a wall must come to a face to be joined to it. */
export const WALL_JOIN_REACH_PX = 12

/**
 * The end of a wall for a pointer position that has already been snapped to the grid.
 * The wall is straightened when it is nearly horizontal, vertical, diagonal, or square to the
 * wall it starts from; and when it nearly reaches the face of another wall it ends exactly on
 * it, so that the two join without a gap or an overlap. `start` is the other end of the wall,
 * or null for its first point. `excludeWallId` is the wall being reshaped.
 */
export function wallEndAt(
  plan: PlanDocument,
  viewport: Viewport,
  start: Point | null,
  point: Point,
  excludeWallId?: string,
): Point {
  const faces = wallFaces(plan, excludeWallId)
  const straight = start
    ? snapWallAngle(
        start,
        point,
        SNAP_TOLERANCE_PX / viewport.scale,
        faceDirectionsAt(faces, start),
      )
    : point
  return roundPoint(
    joinWallEnd(faces, start, straight, WALL_JOIN_REACH_PX / viewport.scale) ??
      straight,
  )
}
