// The crop's handles beyond its four edges: the corners, which move two edges at once, and a new
// crop drawn by dragging across the picture. Points are shares of the turned picture (0 to 1),
// like the crop itself. Pure.
import { CROP_STEP, MIN_CROP_SHARE, isFullCrop, setCropEdge } from './prepare'
import type { Crop } from './prepare'

export type CropCorner =
  'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

export const CROP_CORNERS: CropCorner[] = [
  'top-left',
  'top-right',
  'bottom-right',
  'bottom-left',
]

/** A point on the picture as shares of its width (`x`) and height (`y`). */
export interface SharePoint {
  x: number
  y: number
}

/** A drag shorter than this share on both axes is a click, not a new crop. */
export const DRAW_THRESHOLD = 0.02

const CORNER_EDGES: Record<
  CropCorner,
  { x: 'left' | 'right'; y: 'top' | 'bottom' }
> = {
  'top-left': { x: 'left', y: 'top' },
  'top-right': { x: 'right', y: 'top' },
  'bottom-left': { x: 'left', y: 'bottom' },
  'bottom-right': { x: 'right', y: 'bottom' },
}

/** Where a corner is, as a point on the picture. */
export function cornerPoint(crop: Crop, corner: CropCorner): SharePoint {
  const edges = CORNER_EDGES[corner]
  return { x: crop[edges.x], y: crop[edges.y] }
}

/** Puts a corner at `point`, both of its edges kept inside the picture and the crop wide enough. */
export function setCropCorner(
  crop: Crop,
  corner: CropCorner,
  point: SharePoint,
): Crop {
  const edges = CORNER_EDGES[corner]
  return setCropEdge(setCropEdge(crop, edges.x, point.x), edges.y, point.y)
}

/** Moves a corner by `delta` (shares; positive is right and down). */
export function moveCropCorner(
  crop: Crop,
  corner: CropCorner,
  delta: SharePoint,
): Crop {
  const at = cornerPoint(crop, corner)
  return setCropCorner(crop, corner, { x: at.x + delta.x, y: at.y + delta.y })
}

/** The arrow key that moves a corner, and how far on each axis; null for any other key. */
export function cornerKeyDelta(key: string, shift: boolean): SharePoint | null {
  const step = shift ? CROP_STEP * 10 : CROP_STEP
  switch (key) {
    case 'ArrowLeft':
      return { x: -step, y: 0 }
    case 'ArrowRight':
      return { x: step, y: 0 }
    case 'ArrowUp':
      return { x: 0, y: -step }
    case 'ArrowDown':
      return { x: 0, y: step }
    default:
      return null
  }
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

/** Whether a point lies inside the crop (its edges count as inside). */
export const isInsideCrop = (crop: Crop, point: SharePoint): boolean =>
  point.x >= crop.left &&
  point.x <= crop.right &&
  point.y >= crop.top &&
  point.y <= crop.bottom

/**
 * Whether a drag that starts at `point` draws a new crop: outside the current one, or anywhere
 * while the crop is still the whole picture (then there is no outside).
 */
export const startsNewCrop = (crop: Crop, point: SharePoint): boolean =>
  isFullCrop(crop) || !isInsideCrop(crop, point)

/** One side of a drawn crop: from `from` towards `to`, at least the smallest crop, in the picture. */
function drawnSide(from: number, to: number): [number, number] {
  const start = clamp(from, 0, 1)
  const end = clamp(to, 0, 1)
  if (Math.abs(end - start) >= MIN_CROP_SHARE) {
    return [Math.min(start, end), Math.max(start, end)]
  }
  // Too narrow: grow it the way the pointer went, and back from the picture's edge if it hits it.
  const low = end >= start ? start : start - MIN_CROP_SHARE
  const at = clamp(low, 0, 1 - MIN_CROP_SHARE)
  return [at, at + MIN_CROP_SHARE]
}

/**
 * The crop drawn by dragging from `start` to `end`, kept inside the picture and at least the
 * smallest crop on each side; null while the drag is still a click.
 */
export function drawnCrop(start: SharePoint, end: SharePoint): Crop | null {
  if (
    Math.abs(end.x - start.x) < DRAW_THRESHOLD &&
    Math.abs(end.y - start.y) < DRAW_THRESHOLD
  ) {
    return null
  }
  const [left, right] = drawnSide(start.x, end.x)
  const [top, bottom] = drawnSide(start.y, end.y)
  return { left, top, right, bottom }
}
