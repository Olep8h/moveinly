// For tests: everything the catalogue asks about a place, on the whole plan and on the place's
// neighbourhood (`planAround`), must be the same.
import { expect } from 'vitest'
import { SNUG_MARGIN, fitAmount, fitForPlace } from './fitRanking'
import { fitsInPlace } from './fitsInPlace'
import { freeSpaceAround } from './freeSpace'
import { ghostOf } from './ghost'
import { placementFor } from './placement'
import { planAround } from './planAround'
import type { ProductSize } from './fitRanking'
import type { PlanDocument } from './schema'

/** Products from small to larger than a room, tall and low, with a side not stated. */
export const SIZE_SPREAD: readonly ProductSize[] = [
  { width: 400, depth: 400, height: 450 },
  { width: 800, depth: 600, height: 2000 },
  { width: 1500, depth: 900, height: 800 },
  { width: 2000, depth: 900, height: 800 },
  { width: 2400, depth: 1000, height: 750 },
  { width: 3000, depth: 1600, height: 800 },
  { width: 1800, depth: null, height: 800 },
  { width: null, depth: 600, height: 2100 },
  { width: 4200, depth: 900, height: 2590 },
]

/** The neighbourhood the panel would judge a product of this size against: its largest side plus the margin. */
export const reachFor = (size: ProductSize) =>
  Math.max(size.width ?? 1, size.depth ?? 1) + SNUG_MARGIN

/** Every answer about a product in the place that the catalogue and the plan rely on. */
function answers(plan: PlanDocument, itemId: string, size: ProductSize) {
  const { width, depth, height } = size
  const box =
    width !== null && depth !== null
      ? { width, depth, ...(height === null ? {} : { height }) }
      : null
  return {
    fit: fitForPlace(plan, itemId, size),
    amount: fitAmount(plan, itemId, size),
    space: freeSpaceAround(plan, itemId, height === null ? {} : { height }),
    fits: box && fitsInPlace(plan, itemId, box),
    placement: box && placementFor(plan, itemId, box),
    ghost: box && ghostOf(plan, itemId, box),
  }
}

/** Expects the same answers on the neighbourhood as on the whole plan, for each size. */
export function expectSameAround(
  plan: PlanDocument,
  itemId: string,
  sizes: readonly ProductSize[],
): void {
  for (const size of sizes) {
    const around = planAround(plan, itemId, reachFor(size))
    expect(
      answers(around, itemId, size),
      `${itemId} ${JSON.stringify(size)}`,
    ).toEqual(answers(plan, itemId, size))
  }
}

/** A place a test judged a product for. */
export interface Judged {
  plan: PlanDocument
  itemId: string
  size: ProductSize
}

/** For every place judged, the same answers on its neighbourhood: for the size asked and the spread. */
export function expectSameAroundAll(judged: readonly Judged[]): void {
  const places = new Map<PlanDocument, Map<string, ProductSize[]>>()
  for (const { plan, itemId, size } of judged) {
    const items = places.get(plan) ?? new Map<string, ProductSize[]>()
    places.set(plan, items)
    items.set(itemId, [...(items.get(itemId) ?? []), size])
  }
  for (const [plan, items] of places)
    for (const [itemId, sizes] of items)
      expectSameAround(plan, itemId, [...sizes, ...SIZE_SPREAD])
}
