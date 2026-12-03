import { describe, expect, it } from 'vitest'
import type { PlanDocument } from '#/domain'
import {
  KC,
  candidate,
  candidatesOf,
  input,
  item,
  lamp,
  places,
  plan,
  plant,
  sofa,
  table,
  tv,
} from './roomBudget.fixture'
import { roomProposalView } from './roomProposalView'
import { solveRoom } from './roomSolve'

describe('roomProposalView', () => {
  it('proposes a product for every place within the budget', () => {
    const view = roomProposalView(input())
    expect(view.rows.map((row) => [row.name, row.state.kind])).toEqual([
      ['Sofa', 'pick'],
      ['Coffee table', 'pick'],
      ['Floor lamp', 'pick'],
    ])
    expect(view.choices.map((choice) => choice.itemId)).toEqual([
      sofa.id,
      table.id,
      lamp.id,
    ])
    const spent = view.choices.reduce((sum, entry) => sum + entry.card.price, 0)
    expect(spent).toBeLessThanOrEqual(40_000 * KC)
    expect(view.meter).toEqual({
      spent,
      budget: 40_000 * KC,
      over: null,
      left: 40_000 * KC - spent,
    })
    expect(view.note).toBeNull()
    expect(view.canApply).toBe(true)
    expect(view.isEmpty).toBe(false)
  })

  it('shows the chosen, locked and not-in-catalogue items apart (Review Focus 1)', () => {
    const view = roomProposalView(input())
    expect(view.fixed).toEqual([
      {
        itemId: tv.id,
        name: 'TV stand',
        role: 'chosen',
        product: {
          name: 'Oak TV stand',
          price: 6_490 * KC,
          currency: 'CZK',
          bought: true,
          imageUrl: null,
        },
      },
      {
        itemId: plant.id,
        name: 'Plant',
        role: 'not-in-catalogue',
        product: null,
      },
    ])
  })

  it('says there is nothing to furnish in a room with no places, and offers no apply', () => {
    const bare: PlanDocument = { ...plan, items: [tv, plant] }
    const view = roomProposalView(
      input({ plan: bare, candidates: candidatesOf({ places: [] }) }),
    )
    expect(view.isEmpty).toBe(true)
    expect(view.rows).toEqual([])
    expect(view.canApply).toBe(false)
    expect(view.fixed.map((row) => row.role)).toEqual([
      'chosen',
      'not-in-catalogue',
    ])
    expect(view.wholeRoom).toEqual([{ currency: 'CZK', total: 6_490 * KC }])
  })

  it('says the budget is too small, with the cheapest set and the places to leave out', () => {
    const view = roomProposalView(input({ budget: 15_000 * KC }))
    expect(view.note).toEqual({
      kind: 'too-small',
      minimum: 16_000 * KC,
      leaveOut: [{ itemId: lamp.id, name: 'Floor lamp' }],
    })
    expect(view.rows.every((row) => row.state.kind === 'no-pick')).toBe(true)
    expect(view.canApply).toBe(false)
  })

  it('keeps the other picks when a pin takes the set over the budget (spec 3C)', () => {
    const before = roomProposalView(input({ budget: 20_000 * KC }))
    const pins = { [sofa.id]: 'sofa-dear' }
    // The pin is set; nothing is solved again until "Rebalance the rest".
    const after = roomProposalView(
      input({
        budget: 20_000 * KC,
        solved: solveRoom(plan, places(), new Set(), 20_000 * KC, 'CZK'),
        pins,
        candidates: candidatesOf({ places: places(pins) }),
      }),
    )
    const pickOf = (view: typeof after, itemId: string) => {
      const row = view.rows.find((entry) => entry.itemId === itemId)
      return row?.state.kind === 'pick' ? row.state.card.id : null
    }
    expect(pickOf(after, sofa.id)).toBe('sofa-dear')
    expect(pickOf(after, table.id)).toBe(pickOf(before, table.id))
    expect(pickOf(after, lamp.id)).toBe(pickOf(before, lamp.id))
    const total = after.choices.reduce(
      (sum, entry) => sum + entry.card.price,
      0,
    )
    expect(after.note).toEqual({ kind: 'over', by: total - 20_000 * KC })
    expect(after.meter?.over).toBe(total - 20_000 * KC)
    expect(after.canApply).toBe(false)
    const row = after.rows.find((entry) => entry.itemId === sofa.id)
    expect(row?.state).toMatchObject({ kind: 'pick', isPinned: true })
  })

  it('marks a pin that no longer stands as "No longer fits" and offers no apply (Review Focus 5)', () => {
    const pins = { [sofa.id]: 'sofa-huge' }
    const withHuge = places(pins).map((place) =>
      place.itemId === sofa.id
        ? {
            ...place,
            candidates: [
              ...place.candidates,
              { ...candidate('sofa-huge'), status: 'unknown' as const },
            ],
          }
        : place,
    )
    const view = roomProposalView(
      input({ pins, candidates: candidatesOf({ places: withHuge }) }),
    )
    const row = view.rows.find((entry) => entry.itemId === sofa.id)
    expect(row?.state).toMatchObject({ kind: 'pick', status: 'blocked' })
    expect(view.canApply).toBe(false)
  })

  it('adds the proposal to what is chosen in the market currency, other currencies apart (O6)', () => {
    const withEuro: PlanDocument = {
      ...plan,
      items: [
        ...plan.items,
        item('mirror', 'Mirror', 4700, 300, 600, 50, { productId: 'p-eur' }),
      ],
      products: [
        ...plan.products,
        { id: 'p-eur', name: 'Mirror', price: 9_900, currency: 'EUR' },
      ],
    }
    const view = roomProposalView(input({ plan: withEuro }))
    const spent = view.choices.reduce((sum, entry) => sum + entry.card.price, 0)
    expect(view.wholeRoom).toEqual([
      { currency: 'CZK', total: 6_490 * KC + spent },
      { currency: 'EUR', total: 9_900 },
    ])
  })

  it('drops a pick whose item left the plan (Review Focus 2)', () => {
    const solved = solveRoom(plan, places(), new Set(), 40_000 * KC, 'CZK')
    const withoutLamp: PlanDocument = {
      ...plan,
      items: plan.items.filter((entry) => entry.id !== lamp.id),
    }
    const view = roomProposalView(input({ plan: withoutLamp, solved }))
    expect(view.rows.map((row) => row.itemId)).toEqual([sofa.id, table.id])
    expect(view.choices.map((choice) => choice.itemId)).toEqual([
      sofa.id,
      table.id,
    ])
  })

  it('tells each place that has no pick why', () => {
    const view = roomProposalView(
      input({
        leftOut: new Set([lamp.id]),
        candidates: candidatesOf({
          places: places().map((place) =>
            place.itemId === table.id ? { ...place, candidates: [] } : place,
          ),
        }),
      }),
    )
    expect(view.rows.map((row) => row.state.kind)).toEqual([
      'pick',
      'none-fits',
      'left-out',
    ])
    expect(
      roomProposalView(
        input({
          candidates: candidatesOf({
            places: places().filter((place) => place.itemId === sofa.id),
            failed: [table.id],
            tooMany: [lamp.id],
          }),
        }),
      ).rows.map((row) => row.state.kind),
    ).toEqual(['pick', 'failed', 'too-many'])
    expect(
      roomProposalView(
        input({
          candidates: candidatesOf({ places: [], isLoading: true }),
        }),
      ).rows.map((row) => row.state.kind),
    ).toEqual(['loading', 'loading', 'loading'])
  })

  it('proposes nothing while there is no budget', () => {
    const view = roomProposalView(input({ budget: null }))
    expect(view.rows.every((row) => row.state.kind === 'no-pick')).toBe(true)
    expect(view.meter).toBeNull()
    expect(view.canApply).toBe(false)
  })

  it('shows a place with no pick as loading while a typed budget is still worked out', () => {
    const view = roomProposalView(
      input({ budget: null, isRecalculating: true }),
    )
    expect(view.rows.map((row) => row.state.kind)).toEqual([
      'loading',
      'loading',
      'loading',
    ])
    const settled = roomProposalView(input({ isRecalculating: true }))
    expect(settled.rows.some((row) => row.state.kind === 'pick')).toBe(true)
  })

  it('names the rows a refused apply was about', () => {
    const view = roomProposalView(
      input({ refusal: { itemIds: [table.id], reason: 'locked' } }),
    )
    expect(view.rows.map((row) => [row.itemId, row.refusal])).toEqual([
      [sofa.id, null],
      [table.id, 'locked'],
      [lamp.id, null],
    ])
  })
})
