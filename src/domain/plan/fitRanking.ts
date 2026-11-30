// Real products for a stand-in's place (C3): each gets a fit status — fits, snug (fits, but not
// with 2 cm to spare for errors in the sizes), unknown (a side is not known, and it could fit) or
// no — and the list
// is ordered by it, then by taste, then by price. Two `fitsInPlace` calls per product.
// See docs/superpowers/specs/2026-11-29-fit-ranking-design.md.
import { fitsInPlace } from './fitsInPlace'
import { freeSpaceAround } from './freeSpace'
import type { Fit } from './fitsInPlace'
import type { Point } from '../geometry/vec'
import type { PlanDocument } from './schema'

/** The margin for errors in the sizes (the plan, the shop's rounding, walls), per side, mm. */
export const SNUG_MARGIN = 20

export type FitStatus = 'fits' | 'snug' | 'unknown' | 'no'
export type ProductSide = 'width' | 'depth' | 'height'
const SIDES: readonly ProductSide[] = ['width', 'depth', 'height']

export interface ProductSize {
  width: number | null
  depth: number | null
  height: number | null
}

export type PlaceFit =
  | { status: 'fits'; centre: Point }
  /** `corner`: it fits the stand-in's corner or U shape, but not as a whole rectangle (check which side the corner is on). */
  | { status: 'snug'; centre: Point; corner?: true }
  | { status: 'unknown'; missing: ProductSide[] }
  | { status: 'no'; reason: 'too-tall' | 'no-room' }

/**
 * How a product of this size fits the stand-in's place. A side the product does not state (null,
 * or absent in loose data) is unknown: the product does not fit only if it fails even with that
 * side at its smallest (1 mm), otherwise it is unknown. The stand-in's own size is no guide: a
 * real product may be shallower. A stand-in that is not a rectangle (a corner or U sofa, a round
 * table) judges the product by its own shape, but "fits" needs the product's whole rectangle free:
 * the shop's sizes are the box, and the corner may be on the other side (decision of 2026-11-30).
 * Null for an unknown stand-in.
 */
export function fitForPlace(
  plan: PlanDocument,
  itemId: string,
  size: ProductSize,
): PlaceFit | null {
  if (!plan.items.some((item) => item.id === itemId)) return null
  // `== null` also catches a side absent from data that did not keep to the type.
  const missing = SIDES.filter((side) => size[side] == null)
  const check = (on: PlanDocument, smallest: number, margin: number): Fit =>
    // fitsInPlace gives null only for a size that is not a positive number: no room for it.
    fitsInPlace(on, itemId, {
      width: (size.width ?? smallest) + margin,
      depth: (size.depth ?? smallest) + margin,
      height: (size.height ?? smallest) + margin,
    }) ?? { fits: false, reason: 'no-room' }
  const own = check(plan, 1, 0)
  if (!own.fits) return { status: 'no', reason: own.reason }
  if (missing.length > 0) return { status: 'unknown', missing }
  const box = asRectangle(plan, itemId)
  if (box !== plan && !check(box, 1, 0).fits)
    return { status: 'snug', centre: own.centre, corner: true }
  const larger = check(box, 1, SNUG_MARGIN)
  return { status: larger.fits ? 'fits' : 'snug', centre: own.centre }
}

/** The plan with the stand-in as a plain rectangle; the plan itself when it is one already. */
function asRectangle(plan: PlanDocument, itemId: string): PlanDocument {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  if (!item || item.shape.kind === 'rect') return plan
  return {
    ...plan,
    items: plan.items.map((candidate) =>
      candidate.id === itemId
        ? { ...candidate, shape: { kind: 'rect' } }
        : candidate,
    ),
  }
}

/**
 * How much room a product leaves in the place, or how far it is over: the smallest spare of the
 * limited sides (the free width and depth around the stand-in, the room's height above it), or
 * the largest overrun, in mm, with the side it is on. Null when a side is not stated, or for an
 * unknown stand-in.
 */
export function fitAmount(
  plan: PlanDocument,
  itemId: string,
  size: ProductSize,
):
  | { spare: number; side: ProductSide }
  | { over: number; side: ProductSide }
  | null {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  const { width, depth, height } = size
  if (!item || width == null || depth == null || height == null) return null
  const space = freeSpaceAround(plan, itemId, { height })
  if (!space) return null
  const gaps: Array<{ gap: number; side: ProductSide }> = [
    ...(space.maxWidth === null
      ? []
      : [{ gap: space.maxWidth - width, side: 'width' as const }]),
    ...(space.maxDepth === null
      ? []
      : [{ gap: space.maxDepth - depth, side: 'depth' as const }]),
    { gap: plan.ceilingHeight - item.elevation - height, side: 'height' },
  ]
  // The first of equal gaps: width, then depth, then height.
  const smallest = gaps.reduce((least, entry) =>
    entry.gap < least.gap ? entry : least,
  )
  return smallest.gap >= 0
    ? { spare: smallest.gap, side: smallest.side }
    : { over: -smallest.gap, side: smallest.side }
}

/** A catalogue product as the ranking needs it: plain data, no catalogue types. */
export interface PlaceCandidate extends ProductSize {
  id: string
  /** The taste match, 0 to 1; null without a profile. */
  score: number | null
  price: number
}

const ORDER: Record<FitStatus, number> = { fits: 0, snug: 1, unknown: 2, no: 3 }

/**
 * Every product with its fit status, ordered: fits, snug, unknown, no; then by taste (no score
 * after any), then by price, then by id. Empty for an unknown stand-in.
 */
export function rankForPlace(
  plan: PlanDocument,
  itemId: string,
  products: PlaceCandidate[],
): Array<{ id: string; fit: PlaceFit }> {
  if (!plan.items.some((item) => item.id === itemId)) return []
  return products
    .flatMap((product) => {
      const fit = fitForPlace(plan, itemId, product)
      return fit ? [{ product, fit }] : []
    })
    .sort(
      (a, b) =>
        ORDER[a.fit.status] - ORDER[b.fit.status] ||
        (b.product.score ?? -1) - (a.product.score ?? -1) ||
        a.product.price - b.product.price ||
        (a.product.id < b.product.id
          ? -1
          : a.product.id > b.product.id
            ? 1
            : 0),
    )
    .map(({ product, fit }) => ({ id: product.id, fit }))
}
