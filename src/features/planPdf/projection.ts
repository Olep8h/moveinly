import type { BoundingBox, Point } from '#/domain'
import type { Box } from './sheet'

/** From the flat (mm) to the sheet (mm of paper), at an exact scale. */
export interface Projection {
  /** 50 for 1 : 50. */
  scale: number
  toPaper: (point: Point) => Point
}

/** Puts the middle of what is drawn in the middle of its place on the sheet. */
export function projectionInto(
  bounds: BoundingBox,
  scale: number,
  place: Box,
): Projection {
  const left = place.x + (place.width - (bounds.maxX - bounds.minX) / scale) / 2
  const top = place.y + (place.height - (bounds.maxY - bounds.minY) / scale) / 2
  return {
    scale,
    toPaper: (point) => ({
      x: left + (point.x - bounds.minX) / scale,
      y: top + (point.y - bounds.minY) / scale,
    }),
  }
}
