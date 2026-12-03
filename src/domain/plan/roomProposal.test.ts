import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from './factory'
import { placementFor } from './placement'
import { productItem } from './productPlace'
import {
  JOINT_ROUNDS,
  alternativesFor,
  picksThatDoNotStand,
  proposeRoomSet,
} from './roomProposal'
import type { ProposalCandidate, ProposalPlace } from './roomProposal'
import type { Item, PlanDocument } from './schema'

const KC = 100
const step = 100 * KC

// A room 4000 x 3000; a sofa against the top wall, and a coffee table 400 mm in front of it,
// turned to face the sofa, its back against a sideboard: a deeper table grows towards the sofa.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const sofa: Item = createItem({
  kind: 'sofa',
  name: 'Sofa',
  x: 2000,
  y: 450,
  width: 2000,
  depth: 900,
  height: 800,
  color: '#fbc1b8',
})
const table: Item = {
  ...createItem({
    kind: 'coffee_table',
    name: 'Coffee table',
    x: 2000,
    y: 1600,
    width: 1000,
    depth: 600,
    height: 450,
    color: '#fbc1b8',
  }),
  rotation: 180,
}
// A sideboard back to back with the table holds the table's back where it is.
const sideboard: Item = createItem({
  kind: 'sideboard',
  name: 'Sideboard',
  x: 2000,
  y: 2125,
  width: 1600,
  depth: 450,
  height: 800,
  color: '#fbc1b8',
})
const plan: PlanDocument = {
  ...createEmptyPlan(),
  rooms: [room],
  items: [sofa, table, sideboard],
}

const candidate = (
  id: string,
  koruny: number,
  score: number,
  depth: number,
  width: number,
): ProposalCandidate => ({
  id,
  price: koruny * KC,
  score,
  status: 'fits',
  box: { width, depth },
})

const deepSofa = candidate('s-deep', 20_000, 0.9, 1100, 2000)
const plainSofa = candidate('s-plain', 15_000, 0.5, 900, 2000)
const deepTable = (id = 't-deep') => candidate(id, 5_000, 0.9, 900, 1000)
const smallTable = candidate('t-small', 3_000, 0.5, 600, 1000)

const sofaPlace = (extra: Partial<ProposalPlace> = {}): ProposalPlace => ({
  itemId: sofa.id,
  weight: 3,
  candidates: [deepSofa, plainSofa],
  ...extra,
})
const tablePlace = (extra: Partial<ProposalPlace> = {}): ProposalPlace => ({
  itemId: table.id,
  weight: 2,
  candidates: [deepTable(), smallTable],
  ...extra,
})

/** Stands the picks on a copy one by one; false when one of them does not stand. */
function standsTogether(
  picks: Record<string, string>,
  places: ProposalPlace[],
): boolean {
  let copy = plan
  for (const place of places) {
    const pick = place.candidates.find(
      (entry) => entry.id === picks[place.itemId],
    )
    if (!pick) continue
    const placement = placementFor(copy, place.itemId, pick.box)
    if (!placement) return false
    const item = copy.items.find((entry) => entry.id === place.itemId)
    if (!item) return false
    copy = {
      ...copy,
      items: copy.items.map((entry) =>
        entry.id === item.id
          ? productItem(item, pick.box, placement.centre, item.shape)
          : entry,
      ),
    }
  }
  return true
}

describe('proposeRoomSet', () => {
  it('lets every candidate stand alone', () => {
    for (const pick of [deepSofa, plainSofa])
      expect(placementFor(plan, sofa.id, pick.box)).not.toBeNull()
    for (const pick of [deepTable(), smallTable])
      expect(placementFor(plan, table.id, pick.box)).not.toBeNull()
  })

  it('takes the next table when the deep sofa leaves no room for the first one', () => {
    const places = [sofaPlace(), tablePlace()]
    expect(
      standsTogether({ [sofa.id]: 's-deep', [table.id]: 't-deep' }, places),
    ).toBe(false)
    const set = proposeRoomSet(plan, places, 40_000 * KC, step)
    expect(set.feasible).toBe(true)
    expect(set.picks).toEqual({ [sofa.id]: 's-deep', [table.id]: 't-small' })
    expect(set.total).toBe(23_000 * KC)
    expect(set.crowded).toEqual([])
    expect(set.pinBlocked).toEqual([])
    expect(standsTogether(set.picks, places)).toBe(true)
  })

  it('leaves a place crowded out when nothing of it stands within the rounds', () => {
    const deepOnly = Array.from(
      { length: JOINT_ROUNDS + 1 },
      (_unused, index) => deepTable(`t-deep-${index}`),
    )
    const places = [sofaPlace(), tablePlace({ candidates: deepOnly })]
    const set = proposeRoomSet(plan, places, 40_000 * KC, step)
    expect(set.crowded).toEqual([table.id])
    expect(set.picks).toEqual({ [sofa.id]: 's-deep' })
    expect(set.total).toBe(20_000 * KC)
    expect(set.feasible).toBe(true)
  })

  it('never replaces a pin, and crowds out what it blocks', () => {
    const places = [
      sofaPlace({ pinned: 's-deep' }),
      tablePlace({ candidates: [deepTable()] }),
    ]
    const set = proposeRoomSet(plan, places, 40_000 * KC, step)
    expect(set.picks).toEqual({ [sofa.id]: 's-deep' })
    expect(set.crowded).toEqual([table.id])
  })

  it('marks a pin that does not stand next to an earlier pin, and the set is not feasible', () => {
    const places = [
      sofaPlace({ pinned: 's-deep' }),
      tablePlace({ pinned: 't-deep' }),
    ]
    const set = proposeRoomSet(plan, places, 40_000 * KC, step)
    expect(set.pinBlocked).toEqual([table.id])
    expect(set.feasible).toBe(false)
    expect(set.picks[sofa.id]).toBe('s-deep')
  })

  it('stands the places in the order given', () => {
    const places = [tablePlace(), sofaPlace()]
    const set = proposeRoomSet(plan, places, 40_000 * KC, step)
    expect(set.picks).toEqual({ [sofa.id]: 's-plain', [table.id]: 't-deep' })
    expect(standsTogether(set.picks, places)).toBe(true)
  })

  it('is infeasible, with no picks, when the budget is too small', () => {
    const set = proposeRoomSet(
      plan,
      [sofaPlace(), tablePlace()],
      10_000 * KC,
      step,
    )
    expect(set.feasible).toBe(false)
    expect(set.picks).toEqual({})
    expect(set.minimum).toBe(18_000 * KC)
  })
})

describe('proposeRoomSet when the next round is not feasible', () => {
  it('leaves only the crowded place without a product, the rest as stood (O10)', () => {
    // The deep table does not stand next to the deep sofa; the only other table is too dear for
    // any sofa within the budget, so the second round has no set at all.
    const dearTable = candidate('t-dear', 12_000, 0.5, 600, 1000)
    const places = [
      sofaPlace(),
      tablePlace({ candidates: [deepTable(), dearTable] }),
    ]
    const set = proposeRoomSet(plan, places, 26_000 * KC, step)
    expect(set.feasible).toBe(true)
    expect(set.picks).toEqual({ [sofa.id]: 's-deep' })
    expect(set.crowded).toEqual([table.id])
    expect(set.total).toBe(20_000 * KC)
  })
})

describe('alternativesFor', () => {
  it('lists every candidate of the place, the current one flagged, the ones within the budget first', () => {
    const places = [sofaPlace(), tablePlace()]
    const budget = 25_000 * KC
    const set = proposeRoomSet(plan, places, budget, step)
    expect(set.picks[sofa.id]).toBe('s-deep')
    const cheap = candidate('s-cheap', 10_000, 0.2, 900, 2000)
    const dear = candidate('s-dear', 30_000, 1, 900, 2000)
    const place = sofaPlace({ candidates: [dear, deepSofa, cheap, plainSofa] })
    const alternatives = alternativesFor(set, places, place, budget, step)
    expect(alternatives.map((entry) => entry.candidate.id)).toEqual([
      's-deep',
      's-plain',
      's-cheap',
      's-dear',
    ])
    const byId = new Map(
      alternatives.map((entry) => [entry.candidate.id, entry]),
    )
    expect(byId.get('s-deep')).toMatchObject({
      current: true,
      delta: 0,
      within: true,
    })
    expect(byId.get('s-plain')).toMatchObject({
      current: false,
      delta: -5_000 * KC,
      within: true,
    })
    expect(byId.get('s-dear')).toMatchObject({
      delta: 10_000 * KC,
      within: false,
    })
  })
})

describe("alternativesFor, by the knapsack's rounded prices", () => {
  it('is not within the budget when the rounded prices are over it, though the real ones are not', () => {
    const odd = { ...plainSofa, id: 's-odd', price: 1_500_001 }
    const small = { ...smallTable, price: 200_000 }
    const exact = { ...smallTable, id: 't-exact', price: 299_999 }
    const places = [
      sofaPlace({ candidates: [odd] }),
      tablePlace({ candidates: [small, exact] }),
    ]
    const proposal = {
      picks: { [sofa.id]: 's-odd', [table.id]: small.id },
      total: 1_700_001,
      feasible: true,
      minimum: 0,
      crowded: [],
      pinBlocked: [],
    }
    // Real: 1 500 001 + 299 999 = 1 800 000, the budget. Rounded up to 100 Kč: 1 810 000.
    const [, exactEntry] = alternativesFor(
      proposal,
      places,
      places[1],
      1_800_000,
      step,
    ).sort((a, b) => a.candidate.price - b.candidate.price)
    expect(exactEntry.candidate.id).toBe('t-exact')
    expect(exactEntry.within).toBe(false)
  })
})

describe('picksThatDoNotStand', () => {
  it('names a pick that does not stand next to the ones before it, apart from a pin', () => {
    const places = [sofaPlace(), tablePlace()]
    expect(
      picksThatDoNotStand(plan, places, {
        [sofa.id]: 's-deep',
        [table.id]: 't-deep',
      }),
    ).toEqual({ failed: [table.id], pinBlocked: [] })
    expect(
      picksThatDoNotStand(
        plan,
        [sofaPlace(), tablePlace({ pinned: 't-deep' })],
        {
          [sofa.id]: 's-deep',
          [table.id]: 't-deep',
        },
      ),
    ).toEqual({ failed: [], pinBlocked: [table.id] })
  })

  it('names nothing when the set stands together', () => {
    expect(
      picksThatDoNotStand(plan, [sofaPlace(), tablePlace()], {
        [sofa.id]: 's-deep',
        [table.id]: 't-small',
      }),
    ).toEqual({ failed: [], pinBlocked: [] })
  })
})
