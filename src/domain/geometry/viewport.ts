import type { Point } from './vec'

/**
 * Maps plan space (millimetres) to screen space (pixels): px = mm * scale + offset.
 * This is the single place where millimetres become pixels. Pixels are never stored in the plan.
 */
export interface Viewport {
  /** Pixels per millimetre. */
  scale: number
  offsetX: number
  offsetY: number
}

/** 1 m = 5 px. */
export const MIN_SCALE = 0.005
/** 1 mm = 2 px. */
export const MAX_SCALE = 2

export function mmToPx(p: Point, viewport: Viewport): Point {
  return {
    x: p.x * viewport.scale + viewport.offsetX,
    y: p.y * viewport.scale + viewport.offsetY,
  }
}

/** Inverse of `mmToPx`. The result is not rounded. */
export function pxToMm(p: Point, viewport: Viewport): Point {
  return {
    x: (p.x - viewport.offsetX) / viewport.scale,
    y: (p.y - viewport.offsetY) / viewport.scale,
  }
}

/**
 * Zooms by `factor`, keeping the plan point under `screenPoint` (usually the cursor) in place.
 * The scale is clamped to [MIN_SCALE, MAX_SCALE]. An unusable factor returns the viewport as is.
 */
export function zoomAt(
  viewport: Viewport,
  screenPoint: Point,
  factor: number,
): Viewport {
  if (!Number.isFinite(factor) || factor <= 0) return viewport

  const scale = Math.min(
    MAX_SCALE,
    Math.max(MIN_SCALE, viewport.scale * factor),
  )
  const anchor = pxToMm(screenPoint, viewport)
  return {
    scale,
    offsetX: screenPoint.x - anchor.x * scale,
    offsetY: screenPoint.y - anchor.y * scale,
  }
}

/** Room taken at each side of the canvas by things laid over it, in pixels. */
export interface ViewInsets {
  left: number
  right: number
  top: number
  bottom: number
}

/**
 * The viewport that shows a box of the plan (millimetres) as large as fits in the part of the canvas
 * the insets leave free, centred there. The scale stays between MIN_SCALE and `maxScale`,
 * so a small plan is not blown up.
 */
export function fitViewport(
  box: { minX: number; minY: number; maxX: number; maxY: number },
  canvas: { width: number; height: number },
  insets: ViewInsets,
  options: { maxScale: number },
): Viewport {
  // On a canvas narrower than its panels there is no free area: use what there is.
  const freeWidth = Math.max(1, canvas.width - insets.left - insets.right)
  const freeHeight = Math.max(1, canvas.height - insets.top - insets.bottom)
  const width = box.maxX - box.minX
  const height = box.maxY - box.minY
  const wanted = Math.min(
    width > 0 ? freeWidth / width : Infinity,
    height > 0 ? freeHeight / height : Infinity,
  )
  const scale = Math.min(options.maxScale, Math.max(MIN_SCALE, wanted))
  const centre = {
    x: Math.max(0, insets.left) + freeWidth / 2,
    y: Math.max(0, insets.top) + freeHeight / 2,
  }
  return {
    scale,
    offsetX: centre.x - ((box.minX + box.maxX) / 2) * scale,
    offsetY: centre.y - ((box.minY + box.maxY) / 2) * scale,
  }
}
