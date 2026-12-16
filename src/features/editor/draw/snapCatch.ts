// What a point being drawn has caught, after SketchUp: one name, the strongest. It is read from
// where the point ended up, so it is true however the point got there. Pure.
import {
  closestPointOnSegment,
  faceDirectionsAt,
  vec,
  wallFaces,
} from '#/domain'
import { faceMiddles } from './faceMiddles'
import { snapCorners } from '../canvas/snapping'
import type { PlanDocument, Point } from '#/domain'

export type CatchKind =
  'corner' | 'middle' | 'wall' | 'inline' | 'square' | 'straight'

export interface SnapCatch {
  kind: CatchKind
  /** `inline`: the corner the point is in line with. */
  from?: Point
}

/** Points are whole millimetres; a hair more for slanted walls. */
const SAME = 1.5

export function snapCatch(
  plan: PlanDocument,
  /** The other end of what is being drawn; null for its first point. */
  start: Point | null,
  point: Point,
): SnapCatch | null {
  const corners = snapCorners(plan)
  if (corners.some((corner) => vec.distance(corner, point) <= SAME))
    return { kind: 'corner' }
  const faces = wallFaces(plan)
  if (faceMiddles(faces).some((middle) => vec.distance(middle, point) <= SAME))
    return { kind: 'middle' }
  if (
    faces.some(
      (face) => vec.distance(closestPointOnSegment(point, face), point) <= SAME,
    )
  )
    return { kind: 'wall' }

  let nearest: { from: Point; gap: number } | null = null
  for (const from of corners) {
    const isInLine =
      Math.abs(from.x - point.x) <= 1 || Math.abs(from.y - point.y) <= 1
    const gap = vec.distance(from, point)
    if (isInLine && (nearest === null || gap < nearest.gap))
      nearest = { from, gap }
  }
  if (nearest) return { kind: 'inline', from: nearest.from }

  if (start === null) return null
  const offset = vec.sub(point, start)
  if (vec.length(offset) <= SAME) return null
  const direction = vec.normalize(offset)
  if (
    faceDirectionsAt(faces, start).some(
      (along) => Math.abs(vec.dot(along, direction)) < 0.005,
    )
  )
    return { kind: 'square' }
  return Math.abs(offset.x) <= 1 || Math.abs(offset.y) <= 1
    ? { kind: 'straight' }
    : null
}
