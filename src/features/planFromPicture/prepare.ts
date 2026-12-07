// Preparing a picture before it is read: turned by quarter turns and cropped. The crop is kept as
// shares of the turned picture (0 to 1 on each side), so it does not depend on the size the
// picture is shown at; turning the picture turns the crop with it. Pure.
import type { Rect, Size } from './tiles'

/** Quarter turns clockwise: 0, 90, 180 or 270 degrees. */
export type QuarterTurns = 0 | 1 | 2 | 3

/** The crop as shares of the turned picture: `left < right`, `top < bottom`, all within 0..1. */
export interface Crop {
  left: number
  top: number
  right: number
  bottom: number
}

export type CropEdge = 'left' | 'top' | 'right' | 'bottom'

export const FULL_CROP: Crop = { left: 0, top: 0, right: 1, bottom: 1 }
/** The crop keeps at least this share of each side. */
export const MIN_CROP_SHARE = 0.1
/** One arrow key moves an edge by this share; with Shift, ten times as much. */
export const CROP_STEP = 0.01

/**
 * The prepared picture is drawn at most this large: enough for a quarter to fill the model's
 * limit (2576 px from 55% of the side), within what phones' browsers can draw on a canvas.
 */
export const MAX_PREPARED_EDGE = 4700
export const MAX_PREPARED_PIXELS = 16_000_000

export function turn(turns: QuarterTurns, by: 1 | -1): QuarterTurns {
  return ((turns + by + 4) % 4) as QuarterTurns
}

export function turnedSize(size: Size, turns: QuarterTurns): Size {
  return turns % 2 === 0
    ? { width: size.width, height: size.height }
    : { width: size.height, height: size.width }
}

/** The same part of the picture after one more quarter turn (`1` clockwise, `-1` back). */
export function turnCrop(crop: Crop, by: 1 | -1): Crop {
  return by === 1
    ? {
        left: 1 - crop.bottom,
        top: crop.left,
        right: 1 - crop.top,
        bottom: crop.right,
      }
    : {
        left: crop.top,
        top: 1 - crop.right,
        right: crop.bottom,
        bottom: 1 - crop.left,
      }
}

export const isFullCrop = (crop: Crop): boolean =>
  crop.left <= 0 && crop.top <= 0 && crop.right >= 1 && crop.bottom >= 1

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

/** Puts one edge at `share` of the side, keeping it inside the picture and the crop wide enough. */
export function setCropEdge(crop: Crop, edge: CropEdge, share: number): Crop {
  switch (edge) {
    case 'left':
      return { ...crop, left: clamp(share, 0, crop.right - MIN_CROP_SHARE) }
    case 'right':
      return { ...crop, right: clamp(share, crop.left + MIN_CROP_SHARE, 1) }
    case 'top':
      return { ...crop, top: clamp(share, 0, crop.bottom - MIN_CROP_SHARE) }
    case 'bottom':
      return { ...crop, bottom: clamp(share, crop.top + MIN_CROP_SHARE, 1) }
  }
}

/** Moves one edge by `delta` (a share of the side; positive is right or down). */
export function moveCropEdge(crop: Crop, edge: CropEdge, delta: number): Crop {
  return setCropEdge(crop, edge, crop[edge] + delta)
}

/** The arrow key that moves an edge, and how far; null for any other key. */
export function cropKeyDelta(
  edge: CropEdge,
  key: string,
  shift: boolean,
): number | null {
  const step = shift ? CROP_STEP * 10 : CROP_STEP
  const horizontal = edge === 'left' || edge === 'right'
  if (horizontal && key === 'ArrowLeft') return -step
  if (horizontal && key === 'ArrowRight') return step
  if (!horizontal && key === 'ArrowUp') return -step
  if (!horizontal && key === 'ArrowDown') return step
  return null
}

/** The crop in the turned picture's pixels, whole pixels, never empty. */
export function cropPixels(turned: Size, crop: Crop): Rect {
  const x = Math.round(crop.left * turned.width)
  const y = Math.round(crop.top * turned.height)
  return {
    x,
    y,
    width: Math.max(1, Math.round(crop.right * turned.width) - x),
    height: Math.max(1, Math.round(crop.bottom * turned.height) - y),
  }
}

/** How much the cropped part is scaled when it is drawn (1 or less). */
export function preparedScale(cropped: Size): number {
  return Math.min(
    1,
    MAX_PREPARED_EDGE / Math.max(cropped.width, cropped.height),
    Math.sqrt(MAX_PREPARED_PIXELS / (cropped.width * cropped.height)),
  )
}

/**
 * Where a source picture goes when it is turned: the canvas transform `[a, b, c, d, e, f]` that
 * draws the picture at (0, 0) into the turned frame.
 */
export function turnTransform(
  source: Size,
  turns: QuarterTurns,
): [number, number, number, number, number, number] {
  switch (turns) {
    case 0:
      return [1, 0, 0, 1, 0, 0]
    case 1:
      return [0, 1, -1, 0, source.height, 0]
    case 2:
      return [-1, 0, 0, -1, source.width, source.height]
    case 3:
      return [0, -1, 1, 0, 0, source.width]
  }
}

/** Everything needed to draw the prepared picture: its size, and the scale and crop to draw with. */
export function preparedFrame(
  source: Size,
  turns: QuarterTurns,
  crop: Crop,
): { size: Size; scale: number; crop: Rect } {
  const rect = cropPixels(turnedSize(source, turns), crop)
  const scale = preparedScale(rect)
  return {
    size: {
      width: Math.max(1, Math.floor(rect.width * scale)),
      height: Math.max(1, Math.floor(rect.height * scale)),
    },
    scale,
    crop: rect,
  }
}

/**
 * A photo taller than wide that has not been turned: perhaps a phone photo on its side. A page of a
 * PDF is upright as printed (a booklet's page is taller than wide), so it is never hinted at.
 */
export const looksSideways = (
  source: Size,
  turns: QuarterTurns,
  kind: 'photo' | 'pdf' = 'photo',
): boolean =>
  kind === 'photo' && turns === 0 && source.height > source.width * 1.15
