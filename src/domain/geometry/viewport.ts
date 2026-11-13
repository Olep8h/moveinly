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
