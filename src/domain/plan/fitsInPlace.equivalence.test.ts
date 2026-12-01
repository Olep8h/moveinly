// The free-space search behind `fitsInPlace` looks for what is in the way only as far as can
// change its answer (see `contactsOf` in freeSpace.ts). This test holds it to the search as it was
// (the reference fixtures): every answer the catalogue and the plan rely on must be the same.
import { describe, expect, it } from 'vitest'
import { largeApartment } from './apartment.fixture'
import { fitAmount, fitForPlace } from './fitRanking'
import { fitsInPlace } from './fitsInPlace'
import * as reference from './fitsInPlace.reference.fixture'
import { freeSpaceAround } from './freeSpace'
import { freeSpaceAround as referenceFreeSpace } from './freeSpace.reference.fixture'
import { SIDE_CHANGES, randomCase } from './randomPlan.fixture'
import type { ProductSize } from './fitRanking'
import type { Item, PlanDocument } from './schema'

/** Random cases: at least 2000. Another first seed: FIT_EQUIVALENCE_SEED=<n> pnpm test. */
const RANDOM_CASES = 2000
const FIRST_SEED = Number(process.env.FIT_EQUIVALENCE_SEED ?? 20_261_201)

interface Api {
  fitsInPlace: typeof fitsInPlace
  fitForPlace: typeof fitForPlace
  fitAmount: typeof fitAmount
  freeSpaceAround: typeof freeSpaceAround
}
const now: Api = { fitsInPlace, fitForPlace, fitAmount, freeSpaceAround }
const before: Api = { ...reference, freeSpaceAround: referenceFreeSpace }

/** The fit: its status and where the product stands (as asked, and at the item's own height). */
function fitOf(
  api: Api,
  plan: PlanDocument,
  itemId: string,
  size: ProductSize,
) {
  const { width, depth } = size
  return {
    fit: api.fitForPlace(plan, itemId, size),
    fits:
      width !== null && depth !== null
        ? api.fitsInPlace(plan, itemId, { width, depth })
        : null,
  }
}

/** The room around the place: the free space at the product's height and the mm to spare. */
function roomOf(
  api: Api,
  plan: PlanDocument,
  itemId: string,
  size: ProductSize,
) {
  return {
    amount: api.fitAmount(plan, itemId, size),
    space: api.freeSpaceAround(
      plan,
      itemId,
      size.height === null ? {} : { height: size.height },
    ),
  }
}

function expectSame(
  plan: PlanDocument,
  itemId: string,
  size: ProductSize,
  label: string,
  { room = true } = {},
) {
  const message = `${label} ${JSON.stringify(size)}`
  expect(fitOf(now, plan, itemId, size), message).toEqual(
    fitOf(before, plan, itemId, size),
  )
  if (room)
    expect(roomOf(now, plan, itemId, size), message).toEqual(
      roomOf(before, plan, itemId, size),
    )
}

/**
 * Sizes around the item's own: both sides smaller, equal or larger alike, and a side not stated.
 * (The random cases change each side on its own.)
 */
function sizesAround(item: Item): ProductSize[] {
  const own = { width: item.width, depth: item.depth, height: item.height }
  return [
    ...SIDE_CHANGES.map((change) => ({
      ...own,
      width: Math.max(1, own.width + change),
      depth: Math.max(1, own.depth + change),
    })),
    { ...own, width: null },
    { ...own, depth: null },
    { ...own, height: null },
  ]
}

describe('the bounded contact search gives the answers of the full one', () => {
  for (const seed of [1, 7]) {
    it(`on the large flat ${seed}: every item, sizes around its own`, () => {
      const flat = largeApartment(seed)
      for (const item of flat.items)
        sizesAround(item).forEach((size, index) =>
          // The room around a place depends only on the height (one here), and the reference
          // takes long to measure it on a large plan: it is compared at the own size and 11 mm larger.
          expectSame(flat, item.id, size, `flat ${seed}, ${item.name}`, {
            room: index === 5 || index === 8,
          }),
        )
    }, 120_000)
  }

  it(`on ${RANDOM_CASES} random plans and items`, () => {
    for (let index = 0; index < RANDOM_CASES; index++) {
      const seed = FIRST_SEED + index
      const { plan, itemId, size } = randomCase(seed)
      expectSame(plan, itemId, size, `seed ${seed}`)
    }
  }, 120_000)
})
