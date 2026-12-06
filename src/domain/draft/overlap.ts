// How much two room contours overlap, as a share of the smaller one: counted on a grid over the
// box they share, fine enough for "more than 5%" and fast enough for a whole plan.
import {
  boundingBox,
  polygonArea,
  polygonContainsPoint,
} from '../geometry/polygon'
import type { Point } from '../geometry/vec'

/** Cells along the longer side of the shared box. */
const CELLS = 200

/** The part of the smaller contour that lies in the other one, from 0 to 1. */
export function overlapShare(a: readonly Point[], b: readonly Point[]): number {
  const boxA = boundingBox(a)
  const boxB = boundingBox(b)
  if (!boxA || !boxB) return 0
  const minX = Math.max(boxA.minX, boxB.minX)
  const maxX = Math.min(boxA.maxX, boxB.maxX)
  const minY = Math.max(boxA.minY, boxB.minY)
  const maxY = Math.min(boxA.maxY, boxB.maxY)
  if (maxX <= minX || maxY <= minY) return 0
  const smaller = Math.min(polygonArea(a), polygonArea(b))
  if (smaller === 0) return 0
  const cell = Math.max(maxX - minX, maxY - minY) / CELLS
  let inBoth = 0
  for (let x = minX + cell / 2; x < maxX; x += cell)
    for (let y = minY + cell / 2; y < maxY; y += cell) {
      const p = { x, y }
      if (polygonContainsPoint(a, p) && polygonContainsPoint(b, p)) inBoth++
    }
  return Math.min(1, (inBoth * cell * cell) / smaller)
}
