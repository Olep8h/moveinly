import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from './factory'
import { fitForPlace, rankForPlace } from './fitRanking'
import type { PlaceCandidate } from './fitRanking'
import type { PlanDocument } from './schema'

// A 4 x 3 m room (ceiling 2600); a stand-in 4000 x 900 x 800 from wall to wall along the top wall.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const standIn = createItem({
  kind: 'sofa',
  name: 'Sofa',
  x: 2000,
  y: 450,
  width: 4000,
  depth: 900,
  height: 800,
  color: '#fbc1b8',
})
const plan: PlanDocument = {
  ...createEmptyPlan(),
  rooms: [room],
  items: [standIn],
}
const fit = (
  width: number | null,
  depth: number | null,
  height: number | null,
) => fitForPlace(plan, standIn.id, { width, depth, height })

describe('fitForPlace', () => {
  it('fits with the margin to spare', () => {
    expect(fit(3970, 900, 800)).toMatchObject({
      status: 'fits',
      centre: { x: expect.any(Number), y: expect.any(Number) },
    })
  })

  it('snug: fits as it is, not 2 cm larger', () => {
    expect(fit(3990, 900, 800)?.status).toBe('snug')
    // 2590 + 20 is above the ceiling.
    expect(fit(3000, 900, 2590)?.status).toBe('snug')
  })

  it("unknown: a missing side taken as the stand-in's fits", () => {
    expect(fit(3000, null, 800)).toEqual({
      status: 'unknown',
      missing: ['depth'],
    })
  })

  it("no: too wide even with the stand-in's depth, too tall, or a size that is no size", () => {
    expect(fit(4100, null, 800)).toEqual({ status: 'no', reason: 'no-room' })
    expect(fit(3000, 900, 2700)).toEqual({ status: 'no', reason: 'too-tall' })
    expect(fit(0, 900, 800)).toEqual({ status: 'no', reason: 'no-room' })
  })

  it("a missing side is not judged by the stand-in's own: a shallower product may fit where the stand-in does not", () => {
    // A table just in front of the stand-in, which already overlaps it (its top edge at y = 850).
    const table = createItem({
      kind: 'table',
      name: 'Table',
      x: 2000,
      y: 1250,
      width: 1600,
      depth: 800,
      height: 750,
      color: '#fff',
    })
    const crowded: PlanDocument = { ...plan, items: [standIn, table] }
    const size = { width: 3000, height: 800 }
    expect(
      fitForPlace(crowded, standIn.id, { ...size, depth: 800 })?.status,
    ).toBe('fits')
    expect(fitForPlace(crowded, standIn.id, { ...size, depth: null })).toEqual({
      status: 'unknown',
      missing: ['depth'],
    })
  })

  it("an absent side counts as not stated, never as the stand-in's", () => {
    const size = { width: 3000, height: 800 } as unknown as Parameters<
      typeof fitForPlace
    >[2]
    expect(fitForPlace(plan, standIn.id, size)).toEqual({
      status: 'unknown',
      missing: ['depth'],
    })
  })

  it('an unknown stand-in gives null', () => {
    expect(
      fitForPlace(plan, 'nothing', { width: 1, depth: 1, height: 1 }),
    ).toBeNull()
  })
})

const product = (
  id: string,
  width: number | null,
  extra: Partial<PlaceCandidate> = {},
): PlaceCandidate => ({
  id,
  width,
  depth: 900,
  height: 800,
  score: 0.5,
  price: 1000,
  ...extra,
})

describe('rankForPlace', () => {
  it('fits, snug, unknown, no; then taste, then price', () => {
    const ranked = rankForPlace(plan, standIn.id, [
      product('no', 4100),
      product('snug', 3990),
      product('fits-cheap-low-taste', 3000, { score: 0.2, price: 500 }),
      product('unknown', 3000, { depth: null }),
      product('fits-high-taste', 3000, { score: 0.9, price: 2000 }),
      product('fits-no-score', 3000, { score: null, price: 100 }),
    ])
    expect(ranked.map((entry) => entry.id)).toEqual([
      'fits-high-taste',
      'fits-cheap-low-taste',
      'fits-no-score',
      'snug',
      'unknown',
      'no',
    ])
  })

  it('equal in all else, by id', () => {
    const ranked = rankForPlace(plan, standIn.id, [
      product('b', 3000),
      product('a', 3000),
    ])
    expect(ranked.map((entry) => entry.id)).toEqual(['a', 'b'])
  })

  it('an unknown stand-in gives no list', () => {
    expect(rankForPlace(plan, 'nothing', [product('a', 3000)])).toEqual([])
  })
})
