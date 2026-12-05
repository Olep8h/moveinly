import { mmToPx } from '#/domain'
import { planPreview } from '#/features/projects/planPreview'
import { fittedViewport } from '../state/viewSlice'
import type { PlanDocument, Viewport } from '#/domain'

export interface StandInBox {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Where the project card's picture of `plan` (`PlanThumbnail`) stands on a canvas of `size` while
 * the canvas is still loading (A1): exactly where the canvas will draw the plan when it opens, so
 * nothing jumps when the canvas takes over. Null for an empty plan or a canvas without a size.
 */
export function standInBox(
  plan: PlanDocument,
  size: { width: number; height: number } | null,
): StandInBox | null {
  if (!size) return null
  return pictureBox(plan, fittedViewport(plan, size))
}

/** Where the card's picture of `plan` lies on a canvas showing `viewport`; null for an empty plan. */
export function pictureBox(
  plan: PlanDocument,
  viewport: Viewport,
): StandInBox | null {
  const preview = planPreview(plan)
  if (!preview) return null
  const { viewBox } = preview
  const topLeft = mmToPx({ x: viewBox.x, y: viewBox.y }, viewport)
  return {
    left: topLeft.x,
    top: topLeft.y,
    width: viewBox.width * viewport.scale,
    height: viewBox.height * viewport.scale,
  }
}
