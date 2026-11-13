import { distance } from '../geometry/vec'
import type { Point } from '../geometry/vec'
import type { Underlay } from './schema'

/** Size of an underlay image in its own pixels. */
export interface ImageSize {
  width: number
  height: number
}

export const DEFAULT_UNDERLAY_OPACITY = 0.5

/**
 * Places a freshly added image: centred on `centre` and as large as fits in the given box.
 * The scale is a first guess; the user sets the real one by calibrating.
 */
export function placeUnderlay(input: {
  imageId: string
  image: ImageSize
  centre: Point
  maxWidthMm: number
  maxHeightMm: number
}): Underlay {
  const { imageId, image, centre, maxWidthMm, maxHeightMm } = input
  const mmPerPixel = Math.min(
    maxWidthMm / image.width,
    maxHeightMm / image.height,
  )
  return {
    imageId,
    x: Math.round(centre.x - (image.width * mmPerPixel) / 2) + 0,
    y: Math.round(centre.y - (image.height * mmPerPixel) / 2) + 0,
    mmPerPixel,
    opacity: DEFAULT_UNDERLAY_OPACITY,
    locked: false,
  }
}

/** The area the image covers on the plan, in millimetres. */
export function underlayBounds(
  underlay: Underlay,
  image: ImageSize,
): { x: number; y: number; width: number; height: number } {
  return {
    x: underlay.x,
    y: underlay.y,
    width: image.width * underlay.mmPerPixel,
    height: image.height * underlay.mmPerPixel,
  }
}

/**
 * Sets the real scale of the image from a known distance: `a` and `b` are two points
 * marked on the plan (millimetres, at the current scale) that are really `realLengthMm` apart.
 * Point `a` stays where it is. The image is locked afterwards, ready to be traced.
 * Returns null when the measurement cannot be used.
 */
export function calibrateUnderlay(
  underlay: Underlay,
  a: Point,
  b: Point,
  realLengthMm: number,
): Underlay | null {
  const measured = distance(a, b)
  if (!(measured > 0) || !(realLengthMm > 0) || !Number.isFinite(realLengthMm))
    return null

  const factor = realLengthMm / measured
  return {
    ...underlay,
    mmPerPixel: underlay.mmPerPixel * factor,
    x: Math.round(a.x - (a.x - underlay.x) * factor) + 0,
    y: Math.round(a.y - (a.y - underlay.y) * factor) + 0,
    locked: true,
  }
}
