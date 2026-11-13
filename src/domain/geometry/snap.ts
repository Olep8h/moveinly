import { distance, roundPoint } from './vec'
import type { Point } from './vec'

/**
 * Snaps a point to the nearest node of a square grid and rounds it to integer millimetres.
 * Without a usable step (zero, negative, not finite) the point is only rounded.
 */
export function snapToGrid(p: Point, step: number): Point {
  if (!Number.isFinite(step) || step <= 0) return roundPoint(p)
  return roundPoint({
    x: Math.round(p.x / step) * step,
    y: Math.round(p.y / step) * step,
  })
}

/**
 * Returns the candidate nearest to `p` within `tolerance` (inclusive), or null.
 * The first candidate wins a tie. The caller decides where candidates come from
 * (room corners, wall outline corners, item corners).
 */
export function snapToPoints(
  p: Point,
  candidates: ReadonlyArray<Point>,
  tolerance: number,
): Point | null {
  let best: Point | null = null
  let bestDistance = Infinity
  for (const candidate of candidates) {
    const candidateDistance = distance(p, candidate)
    if (candidateDistance <= tolerance && candidateDistance < bestDistance) {
      best = candidate
      bestDistance = candidateDistance
    }
  }
  return best
}
