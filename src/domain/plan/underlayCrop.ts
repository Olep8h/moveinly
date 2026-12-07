// The shown part of a plan image (schema version 8): a rectangle in the image's own pixels.
// The document does not hold the image's size, so every answer here is clamped to the image.
import { wallPolygon } from '../geometry/freeWall'
import { boundingBox } from '../geometry/polygon'
import { roomWalls } from '../geometry/walls'
import type { ImageSize } from './underlay'
import type { PlanDocument, Underlay, UnderlayCrop } from './schema'

/** A crop leaves at least this much of the plan around the drawn rooms, in millimetres. */
export const CROP_MIN_MARGIN_MM = 1000
/** ...or this share of the larger side of the drawn rooms' box, when that is more. */
export const CROP_MARGIN_SHARE = 0.1

/** A rectangle in millimetres on the plan. */
export interface PlanRect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * The part of the image that is shown, in its pixels: the crop clamped to the image, or the whole
 * image when there is no crop or the crop misses the image altogether (a picture is never hidden
 * by a crop that has nothing of it).
 */
export function visibleCrop(
  underlay: Underlay,
  image: ImageSize,
): UnderlayCrop {
  const whole = { x: 0, y: 0, width: image.width, height: image.height }
  const { crop } = underlay
  if (!crop) return whole
  const left = Math.min(crop.x, image.width)
  const top = Math.min(crop.y, image.height)
  const right = Math.min(crop.x + crop.width, image.width)
  const bottom = Math.min(crop.y + crop.height, image.height)
  if (right <= left || bottom <= top) return whole
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/** The area the shown part of the image covers on the plan, in millimetres. */
export function visibleUnderlayBounds(
  underlay: Underlay,
  image: ImageSize,
): PlanRect {
  const crop = visibleCrop(underlay, image)
  return {
    x: underlay.x + crop.x * underlay.mmPerPixel,
    y: underlay.y + crop.y * underlay.mmPerPixel,
    width: crop.width * underlay.mmPerPixel,
    height: crop.height * underlay.mmPerPixel,
  }
}

/**
 * The crop that shows the plan's rooms and free walls with a margin around them
 * (`CROP_MIN_MARGIN_MM`, or `CROP_MARGIN_SHARE` of the larger side when that is more), in the
 * image's pixels, clamped to the image. Null when nothing is drawn, or nothing drawn is over the image.
 */
export function cropAroundPlan(
  plan: PlanDocument,
  underlay: Underlay,
  image: ImageSize,
): UnderlayCrop | null {
  const box = boundingBox([
    ...plan.rooms.flatMap((room) => [
      ...room.points,
      ...roomWalls(room, plan.wallThickness).flatMap((wall) => wall.polygon),
    ]),
    ...plan.walls.flatMap(wallPolygon),
  ])
  if (!box) return null
  const margin = Math.max(
    CROP_MIN_MARGIN_MM,
    Math.max(box.maxX - box.minX, box.maxY - box.minY) * CROP_MARGIN_SHARE,
  )
  const toPixel = (mm: number, origin: number) =>
    (mm - origin) / underlay.mmPerPixel
  const clampTo = (value: number, max: number) =>
    Math.min(max, Math.max(0, value))
  const left = clampTo(
    Math.floor(toPixel(box.minX - margin, underlay.x)),
    image.width,
  )
  const top = clampTo(
    Math.floor(toPixel(box.minY - margin, underlay.y)),
    image.height,
  )
  const right = clampTo(
    Math.ceil(toPixel(box.maxX + margin, underlay.x)),
    image.width,
  )
  const bottom = clampTo(
    Math.ceil(toPixel(box.maxY + margin, underlay.y)),
    image.height,
  )
  if (right <= left || bottom <= top) return null
  return { x: left, y: top, width: right - left, height: bottom - top }
}
