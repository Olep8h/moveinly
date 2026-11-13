import { EPSILON, add, cross, distance, dot, length, scale, sub } from './vec'
import type { Point } from './vec'

export interface Segment {
  a: Point
  b: Point
}

export function segmentLength(s: Segment): number {
  return distance(s.a, s.b)
}

/** Closest point of the segment to `p`, clamped to the ends. */
export function closestPointOnSegment(p: Point, s: Segment): Point {
  const ab = sub(s.b, s.a)
  const lengthSquared = dot(ab, ab)
  if (lengthSquared === 0) return { ...s.a }

  const t = Math.min(1, Math.max(0, dot(sub(p, s.a), ab) / lengthSquared))
  return add(s.a, scale(ab, t))
}

export function distanceToSegment(p: Point, s: Segment): number {
  return distance(p, closestPointOnSegment(p, s))
}

function areParallel(d1: Point, d2: Point): boolean {
  return Math.abs(cross(d1, d2)) <= EPSILON * length(d1) * length(d2)
}

/**
 * Intersection of two infinite lines, each given by a point and a direction.
 * Returns null when the lines are parallel (or a direction is zero).
 */
export function lineIntersection(
  p1: Point,
  d1: Point,
  p2: Point,
  d2: Point,
): Point | null {
  if (areParallel(d1, d2)) return null
  const t = cross(sub(p2, p1), d2) / cross(d1, d2)
  return add(p1, scale(d1, t))
}

/**
 * Intersection point of two segments. Touching ends count.
 * Parallel and collinear segments return null, even when they overlap.
 */
export function segmentIntersection(s1: Segment, s2: Segment): Point | null {
  const d1 = sub(s1.b, s1.a)
  const d2 = sub(s2.b, s2.a)
  if (areParallel(d1, d2)) return null

  const denominator = cross(d1, d2)
  const offset = sub(s2.a, s1.a)
  const t = cross(offset, d2) / denominator
  const u = cross(offset, d1) / denominator
  if (t < -EPSILON || t > 1 + EPSILON || u < -EPSILON || u > 1 + EPSILON)
    return null

  return add(s1.a, scale(d1, t))
}
