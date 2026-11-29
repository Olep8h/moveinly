// Real products for a stand-in's place (C3): each gets a fit status — fits, snug (fits, but not
// with 2 cm to spare for errors in the sizes), unknown (a side is not known) or no — and the list
// is ordered by it, then by taste, then by price. Two `fitsInPlace` calls per product.
// See docs/superpowers/specs/2026-11-29-fit-ranking-design.md.
import { fitsInPlace } from './fitsInPlace'
import type { Point } from '../geometry/vec'
import type { PlanDocument } from './schema'

/** The margin for errors in the sizes (the plan, the shop's rounding, walls), per side, mm. */
export const SNUG_MARGIN = 20

export type FitStatus = 'fits' | 'snug' | 'unknown' | 'no'
type ProductSide = 'width' | 'depth' | 'height'
const SIDES: readonly ProductSide[] = ['width', 'depth', 'height']

export interface ProductSize {
  width: number | null
  depth: number | null
  height: number | null
}

export type PlaceFit =
  | { status: 'fits' | 'snug'; centre: Point }
  | { status: 'unknown'; missing: ProductSide[] }
  | { status: 'no'; reason: 'too-tall' | 'no-room' }

/**
 * How a product of this size fits the stand-in's place. A side the product does not state is
 * taken as the stand-in's own: if even then it does not fit, it does not; if it does, it is
 * unknown. Null for an unknown stand-in.
 */
export function fitForPlace(
  plan: PlanDocument,
  itemId: string,
  size: ProductSize,
): PlaceFit | null {
  const standIn = plan.items.find((item) => item.id === itemId)
  if (!standIn) return null
  const missing = SIDES.filter((side) => size[side] === null)
  const full = {
    width: size.width ?? standIn.width,
    depth: size.depth ?? standIn.depth,
    height: size.height ?? standIn.height,
  }
  // fitsInPlace gives null only for a size that is not a positive number: no room for it.
  const own = fitsInPlace(plan, itemId, full) ?? {
    fits: false as const,
    reason: 'no-room' as const,
  }
  if (!own.fits) return { status: 'no', reason: own.reason }
  if (missing.length > 0) return { status: 'unknown', missing }
  const larger = fitsInPlace(plan, itemId, {
    width: full.width + SNUG_MARGIN,
    depth: full.depth + SNUG_MARGIN,
    height: full.height + SNUG_MARGIN,
  })
  return { status: larger?.fits ? 'fits' : 'snug', centre: own.centre }
}
