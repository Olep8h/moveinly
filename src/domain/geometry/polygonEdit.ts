import {
  EPSILON,
  add,
  cross,
  length,
  normalize,
  roundPoint,
  scale,
  sub,
} from './vec'
import type { Point } from './vec'

/** Moves every point by `delta`. Results are rounded to integer millimetres; other properties are kept. */
export function translatePoints<T extends Point>(
  points: ReadonlyArray<T>,
  delta: Point,
): T[] {
  return points.map((point) => ({ ...point, ...roundPoint(add(point, delta)) }))
}

/**
 * Sets the length of the edge that starts at `edgeIndex`, keeping its start point and direction.
 * The end point moves along the edge. When the edge after next is parallel to this one
 * (as in a rectangle), the neighbouring side moves as a whole, so right angles are preserved.
 * Results are rounded to integer millimetres. Unusable input returns the points unchanged.
 */
export function setEdgeLength<T extends Point>(
  points: ReadonlyArray<T>,
  edgeIndex: number,
  newLength: number,
): T[] {
  const count = points.length
  const unchanged = [...points]
  if (!Number.isInteger(edgeIndex) || edgeIndex < 0 || edgeIndex >= count)
    return unchanged
  if (!Number.isFinite(newLength) || newLength <= 0) return unchanged

  const endIndex = (edgeIndex + 1) % count
  const edge = sub(points[endIndex], points[edgeIndex])
  const currentLength = length(edge)
  if (currentLength <= EPSILON) return unchanged

  const direction = normalize(edge)
  const delta = scale(direction, newLength - currentLength)
  const moved = new Set([endIndex])

  if (count >= 4) {
    const nextIndex = (edgeIndex + 2) % count
    const opposite = sub(points[(edgeIndex + 3) % count], points[nextIndex])
    const isParallel =
      Math.abs(cross(direction, opposite)) <= EPSILON * length(opposite)
    if (isParallel) moved.add(nextIndex)
  }

  return points.map((point, index) =>
    moved.has(index) ? { ...point, ...roundPoint(add(point, delta)) } : point,
  )
}
