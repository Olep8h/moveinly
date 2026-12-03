import { describe, expect, it } from 'vitest'
import { catalogueKindsFor } from '../catalogue/kinds'
import { largeApartment, sequence } from './apartment.fixture'
import { stepFor } from './roomBudget'
import { picksThatDoNotStand, proposeRoomSet } from './roomProposal'
import type { ProposalPlace } from './roomProposal'

const KC = 100

/**
 * The panel solves the set again for every budget the slider settles on (a deferred value, so
 * the slider itself never waits). The whole path: 12 places (the most asked for, O11) of 48
 * candidates (two pages of 24) on the large flat, the joint check of every round and the check of
 * a hand-changed set. The candidates are around their stand-in's size, some deeper or wider, so
 * the joint check has work to do. Measured 2026-12-02: about 75 ms on the owner's machine. The
 * bound is a quarter of a second: what still feels like an answer to letting the slider go, with
 * room for a slower CI runner (about three times the measured time).
 */
function placesOn(plan: ReturnType<typeof largeApartment>): ProposalPlace[] {
  const random = sequence(7)
  return plan.items
    .filter(
      (item) =>
        item.productId === undefined &&
        item.standsOn === undefined &&
        catalogueKindsFor(item.kind).length > 0,
    )
    .slice(0, 12)
    .map((item, index) => ({
      itemId: item.id,
      weight: ((index % 3) + 1) as ProposalPlace['weight'],
      candidates: Array.from({ length: 48 }, (_unused, k) => ({
        id: `${item.id}-${k}`,
        price: (500 + Math.floor(random() * 40_000)) * KC,
        score: random(),
        status: 'fits' as const,
        box: {
          width: Math.round(item.width * (0.8 + random() * 0.4)),
          depth: Math.round(item.depth * (0.8 + random() * 0.4)),
          height: item.height,
        },
      })),
    }))
}

describe('the room set on the large flat', () => {
  it('is solved and checked in under 250 ms', () => {
    const plan = largeApartment()
    const places = placesOn(plan)
    expect(places).toHaveLength(12)
    const budget = 150_000 * KC
    const step = stepFor('CZK', budget)
    proposeRoomSet(plan, places, budget, step) // warm up
    // The fastest of five runs: the work itself, not the other test files running beside it
    // (the whole suite runs in parallel, which made a mean of five 300 ms once).
    let fastest = Infinity
    for (let run = 0; run < 5; run++) {
      const start = performance.now()
      const set = proposeRoomSet(plan, places, budget, step)
      picksThatDoNotStand(plan, places, set.picks)
      fastest = Math.min(fastest, performance.now() - start)
    }
    expect(fastest).toBeLessThan(250)
  })
})
