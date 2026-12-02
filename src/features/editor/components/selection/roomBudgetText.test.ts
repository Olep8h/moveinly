import { describe, expect, it } from 'vitest'
import type { RoomPlace, RoomSpending } from '#/domain'
import { roomBudgetLines } from './roomBudgetText'

// Intl writes a no-break space between thousands and before the currency.
const plain = (text: string) => text.replace(/\s/g, ' ')
const linesOf = (result: ReturnType<typeof roomBudgetLines>) => ({
  budget: result.budget === null ? null : plain(result.budget),
  sums: result.sums.map(plain),
  notes: result.notes,
  placeCount: result.placeCount,
})

const SPENT: RoomSpending = {
  totals: [
    { currency: 'CZK', chosen: 2498000, bought: 649000, toBuy: 1849000 },
  ],
  withoutProduct: ['a', 'b', 'c'],
  withoutPrice: ['d'],
}
const place = (itemId: string, role: RoomPlace['role']): RoomPlace => ({
  itemId,
  kind: 'sofa',
  role,
  weight: 3,
})
const PLACES = [place('a', 'place'), place('b', 'place'), place('c', 'locked')]
const BUDGET = { amount: 3000000, currency: 'CZK' }

describe('the budget block of a room card', () => {
  it('says only "Set a budget" while the room has none', () => {
    expect(linesOf(roomBudgetLines(undefined, SPENT, PLACES, 'en'))).toEqual({
      budget: null,
      sums: [],
      notes: [],
      placeCount: 2,
    })
  })

  it('gives the budget first, then what is chosen, bought and to buy', () => {
    expect(linesOf(roomBudgetLines(BUDGET, SPENT, PLACES, 'en'))).toEqual({
      budget: 'Budget CZK 30,000',
      sums: ['Chosen CZK 24,980 · bought CZK 6,490 · to buy CZK 18,490'],
      notes: ['Without a product: 3', 'Without a price: 1'],
      placeCount: 2,
    })
    expect(linesOf(roomBudgetLines(BUDGET, SPENT, PLACES, 'cs'))).toEqual({
      budget: 'Rozpočet 30 000 Kč',
      sums: ['Vybráno 24 980 Kč · koupeno 6 490 Kč · zbývá koupit 18 490 Kč'],
      notes: ['Bez produktu: 3', 'Bez ceny: 1'],
      placeCount: 2,
    })
  })

  it('keeps every currency on its own line', () => {
    const spent: RoomSpending = {
      totals: [
        { currency: 'CZK', chosen: 2498000, bought: 0, toBuy: 2498000 },
        { currency: 'EUR', chosen: 19900, bought: 19900, toBuy: 0 },
      ],
      withoutProduct: [],
      withoutPrice: [],
    }
    expect(linesOf(roomBudgetLines(BUDGET, spent, [], 'cs')).sums).toEqual([
      'Vybráno 24 980 Kč · koupeno 0 Kč · zbývá koupit 24 980 Kč',
      'Vybráno 199 € · koupeno 199 € · zbývá koupit 0 €',
    ])
  })

  it('has no sums and no places for an empty room', () => {
    const empty: RoomSpending = {
      totals: [],
      withoutProduct: [],
      withoutPrice: [],
    }
    expect(linesOf(roomBudgetLines(BUDGET, empty, [], 'en'))).toEqual({
      budget: 'Budget CZK 30,000',
      sums: [],
      notes: [],
      placeCount: 0,
    })
  })
})
