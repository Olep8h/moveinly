import { describe, expect, it } from 'vitest'
import { sequence } from './apartment.fixture'
import { createEmptyPlan, createItem, createRectRoom } from './factory'
import { createProduct } from './products'
import {
  chooseSet,
  kindWeight,
  placesToLeaveOut,
  roomPlaces,
  stepFor,
} from './roomBudget'
import type { SetCandidate, SetGroup } from './roomBudget'
import type { Item, PlanDocument } from './schema'

const KC = 100 // haléřů in a koruna

describe('roomPlaces', () => {
  const room = createRectRoom({ x: 0, y: 0, width: 5000, depth: 4000 })
  const make = (kind: string, x: number, width: number, depth = 600): Item =>
    createItem({
      kind,
      name: kind,
      x,
      y: 2000,
      width,
      depth,
      height: 800,
      color: '#fbc1b8',
    })
  const product = createProduct({ name: 'Sofa' })
  const emptySofa = make('sofa', 1000, 2200, 950)
  const chosenSofa = { ...make('sofa', 2500, 2000, 900), productId: product.id }
  const lockedChair = { ...make('chair', 3500, 450, 500), locked: true }
  const kitchen = make('kitchen_base', 4500, 600)
  const lamp = make('floor_lamp', 600, 400, 400)
  const plan: PlanDocument = {
    ...createEmptyPlan(),
    rooms: [room],
    items: [lamp, kitchen, lockedChair, chosenSofa, emptySofa],
    products: [product],
  }

  it('gives each item in the room its role', () => {
    const roles = new Map(
      roomPlaces(plan, room.id).map((place) => [place.itemId, place.role]),
    )
    expect(roles.get(emptySofa.id)).toBe('place')
    expect(roles.get(chosenSofa.id)).toBe('chosen')
    expect(roles.get(lockedChair.id)).toBe('locked')
    expect(roles.get(kitchen.id)).toBe('not-in-catalogue')
    expect(roles.get(lamp.id)).toBe('place')
  })

  it('orders by weight, then by the larger footprint, then by id', () => {
    expect(roomPlaces(plan, room.id).map((place) => place.itemId)).toEqual([
      emptySofa.id,
      chosenSofa.id,
      lockedChair.id,
      kitchen.id,
      lamp.id,
    ])
  })

  it('gives nothing for an unknown room', () => {
    expect(roomPlaces(plan, 'nope')).toEqual([])
  })
})

describe('kindWeight', () => {
  it('weighs the big pieces most and lamps and unknown kinds least', () => {
    expect(kindWeight('sofa')).toBe(3)
    expect(kindWeight('wardrobe')).toBe(3)
    expect(kindWeight('chair')).toBe(2)
    expect(kindWeight('nightstand')).toBe(2)
    expect(kindWeight('rug')).toBe(1)
    expect(kindWeight('plant')).toBe(1)
  })
})

describe('stepFor', () => {
  it('is 100 Kč or 4 EUR, and grows so that a budget is at most 2 000 steps', () => {
    expect(stepFor('CZK', 50_000_00)).toBe(10_000)
    expect(stepFor('EUR', 2_000_00)).toBe(400)
    expect(stepFor('CZK', 1_000_000_00)).toBe(50_000)
    expect(1_000_000_00 / stepFor('CZK', 1_000_000_00)).toBeLessThanOrEqual(
      2000,
    )
    expect(stepFor('EUR', 1_000_000_00) % 400).toBe(0)
  })
})

const candidate = (
  id: string,
  koruny: number,
  score: number | null,
  status: SetCandidate['status'] = 'fits',
): SetCandidate => ({ id, price: koruny * KC, score, status })

const step = 100 * KC

describe('chooseSet', () => {
  const groups: SetGroup[] = [
    {
      placeId: 'sofa',
      weight: 3,
      candidates: [
        candidate('s1', 18_000, 0.9),
        candidate('s2', 12_000, 0.6),
        candidate('s3', 25_000, 1),
      ],
    },
    {
      placeId: 'table',
      weight: 2,
      candidates: [
        candidate('t1', 8_000, 0.8),
        candidate('t2', 4_000, 0.5, 'snug'),
      ],
    },
    {
      placeId: 'lamp',
      weight: 1,
      candidates: [
        candidate('l1', 3_000, 0.9),
        candidate('l2', 1_000, 0.4, 'unknown'),
      ],
    },
  ]

  it('takes the set of the highest value within the budget', () => {
    const set = chooseSet(groups, 30_000 * KC, step)
    expect(set.feasible).toBe(true)
    expect(set.picks).toEqual({ sofa: 's1', table: 't1', lamp: 'l1' })
    expect(set.total).toBe(29_000 * KC)
    expect(set.minimum).toBe(17_000 * KC)
  })

  it('never goes over the budget', () => {
    for (const budget of [17_000, 20_000, 23_500, 26_000, 30_000, 40_000]) {
      const set = chooseSet(groups, budget * KC, step)
      expect(set.feasible).toBe(true)
      expect(set.total).toBeLessThanOrEqual(budget * KC)
    }
  })

  it('takes the cheaper of two equal values, then the lower id', () => {
    const cheaper = chooseSet(
      [
        {
          placeId: 'a',
          weight: 2,
          candidates: [candidate('x', 500, 0.5), candidate('y', 300, 0.5)],
        },
      ],
      1_000 * KC,
      step,
    )
    expect(cheaper.picks).toEqual({ a: 'y' })
    const lower = chooseSet(
      [
        {
          placeId: 'a',
          weight: 2,
          candidates: [candidate('y', 300, 0.5), candidate('x', 300, 0.5)],
        },
      ],
      1_000 * KC,
      step,
    )
    expect(lower.picks).toEqual({ a: 'x' })
  })

  it('without a profile takes the cheapest that fits, then the cheapest snug one', () => {
    const set = chooseSet(
      [
        {
          placeId: 'a',
          weight: 3,
          candidates: [
            candidate('dear', 900, null),
            candidate('cheap', 300, null),
            candidate('snug', 100, null, 'snug'),
          ],
        },
      ],
      1_000 * KC,
      step,
    )
    expect(set.picks).toEqual({ a: 'cheap' })
    const tight = chooseSet(
      [
        {
          placeId: 'a',
          weight: 3,
          candidates: [
            candidate('cheap', 300, null),
            candidate('snug', 100, null, 'snug'),
          ],
        },
      ],
      200 * KC,
      step,
    )
    expect(tight.picks).toEqual({ a: 'snug' })
  })

  it('rounds prices up to a step, so a set is infeasible below its rounded cost', () => {
    const two: SetGroup[] = ['a', 'b'].map((placeId) => ({
      placeId,
      weight: 2,
      candidates: [
        { id: `${placeId}1`, price: 15_050, score: 0.5, status: 'fits' },
      ],
    }))
    const short = chooseSet(two, 30_000, 10_000)
    expect(short.feasible).toBe(false)
    expect(short.picks).toEqual({})
    expect(short.total).toBe(0)
    expect(short.minimum).toBe(40_000)
    const enough = chooseSet(two, 40_000, 10_000)
    expect(enough.feasible).toBe(true)
    expect(enough.total).toBe(30_100)
  })

  it('uses only the pin of a pinned group, and counts a pin over the budget', () => {
    const pinned = groups.map((group) =>
      group.placeId === 'sofa' ? { ...group, pinned: 's2' } : group,
    )
    const set = chooseSet(pinned, 30_000 * KC, step)
    expect(set.picks.sofa).toBe('s2')
    expect(set.picks).toEqual({ sofa: 's2', table: 't1', lamp: 'l1' })
    const dear = groups.map((group) =>
      group.placeId === 'sofa' ? { ...group, pinned: 's3' } : group,
    )
    const over = chooseSet(dear, 26_000 * KC, step)
    expect(over.feasible).toBe(false)
    expect(over.minimum).toBe(30_000 * KC)
  })

  it('skips a group with no candidates', () => {
    const set = chooseSet(
      [...groups, { placeId: 'rug', weight: 1, candidates: [] }],
      30_000 * KC,
      step,
    )
    expect(set.feasible).toBe(true)
    expect(set.picks).not.toHaveProperty('rug')
    expect(chooseSet([], 1_000, step)).toEqual({
      picks: {},
      total: 0,
      feasible: true,
      minimum: 0,
    })
  })

  it('gives the same picks whatever the order of the candidates', () => {
    const random = sequence(7)
    const shuffled = groups.map((group) => ({
      ...group,
      candidates: [...group.candidates].sort(() => random() - 0.5).reverse(),
    }))
    for (const budget of [17_000, 22_000, 30_000])
      expect(chooseSet(shuffled, budget * KC, step).picks).toEqual(
        chooseSet(groups, budget * KC, step).picks,
      )
  })

  it('finds the best value a search of every set finds', () => {
    const random = sequence(11)
    const value = (group: SetGroup, entry: SetCandidate) =>
      Math.round(
        1000 *
          group.weight *
          (entry.score ?? 0.5) *
          { fits: 1, snug: 0.9, unknown: 0.8 }[entry.status],
      )
    for (let round = 0; round < 40; round++) {
      const random3 = () => Math.floor(random() * 3)
      const trial: SetGroup[] = Array.from({ length: 3 }, (_g, index) => ({
        placeId: `p${index}`,
        weight: (1 + random3()) as 1 | 2 | 3,
        candidates: Array.from({ length: 1 + random3() * 2 }, (_c, k) =>
          candidate(
            `c${index}-${k}`,
            100 + Math.floor(random() * 9_000),
            Math.round(random() * 100) / 100,
            (['fits', 'snug', 'unknown'] as const)[random3()],
          ),
        ),
      }))
      const budget = Math.floor(5_000 + random() * 15_000) * KC
      let best = -1
      const walk = (index: number, cost: number, sum: number) => {
        if (index === trial.length) {
          if (cost <= Math.floor(budget / step)) best = Math.max(best, sum)
          return
        }
        for (const entry of trial[index].candidates)
          walk(
            index + 1,
            cost + Math.ceil(entry.price / step),
            sum + value(trial[index], entry),
          )
      }
      walk(0, 0, 0)
      const set = chooseSet(trial, budget, step)
      expect(set.feasible).toBe(best >= 0)
      if (!set.feasible) continue
      const got = trial.reduce((sum, group) => {
        const pick = group.candidates.find(
          (entry) => entry.id === set.picks[group.placeId],
        )
        if (!pick) throw new Error('no pick')
        return sum + value(group, pick)
      }, 0)
      expect(got).toBe(best)
      expect(set.total).toBeLessThanOrEqual(budget)
    }
  })

  it('is quick for 12 places of 48 candidates over 2 000 steps', () => {
    const random = sequence(3)
    const many: SetGroup[] = Array.from({ length: 12 }, (_g, index) => ({
      placeId: `p${index}`,
      weight: ((index % 3) + 1) as 1 | 2 | 3,
      candidates: Array.from({ length: 48 }, (_c, k) =>
        candidate(
          `c${index}-${k}`,
          500 + Math.floor(random() * 40_000),
          random(),
        ),
      ),
    }))
    const budget = 200_000 * KC
    chooseSet(many, budget, step) // warm up
    const start = performance.now()
    const set = chooseSet(many, budget, step)
    expect(performance.now() - start).toBeLessThan(50)
    expect(set.feasible).toBe(true)
  })
})

describe('placesToLeaveOut', () => {
  const groups: SetGroup[] = [
    { placeId: 'sofa', weight: 3, candidates: [candidate('s', 20_000, 0.5)] },
    { placeId: 'chair', weight: 2, candidates: [candidate('c', 3_000, 0.5)] },
    { placeId: 'lamp', weight: 1, candidates: [candidate('l', 2_000, 0.5)] },
    { placeId: 'rug', weight: 1, candidates: [candidate('r', 4_000, 0.5)] },
  ]

  it('is empty when the set is feasible', () => {
    expect(placesToLeaveOut(groups, 30_000 * KC, step)).toEqual([])
  })

  it('leaves out the lightest places, the dearer first, until the rest is feasible', () => {
    expect(placesToLeaveOut(groups, 25_000 * KC, step)).toEqual(['rug'])
    expect(placesToLeaveOut(groups, 23_000 * KC, step)).toEqual(['rug', 'lamp'])
    expect(placesToLeaveOut(groups, 20_000 * KC, step)).toEqual([
      'rug',
      'lamp',
      'chair',
    ])
  })

  it('never leaves out a pinned place', () => {
    const pinned = groups.map((group) =>
      group.placeId === 'rug' ? { ...group, pinned: 'r' } : group,
    )
    expect(placesToLeaveOut(pinned, 25_000 * KC, step)).toEqual([
      'lamp',
      'chair',
    ])
  })

  it('is empty when no leaving out makes the pins fit', () => {
    const pinned = groups.map((group) =>
      group.placeId === 'sofa' ? { ...group, pinned: 's' } : group,
    )
    expect(placesToLeaveOut(pinned, 10_000 * KC, step)).toEqual([])
  })
})
