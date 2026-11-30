import { describe, expect, it } from 'vitest'
import { cardsOfRow, columnsFor, needsMore } from './catalogGrid'

describe('the catalogue grid', () => {
  it('fits as many columns of at least 260 px as the width holds', () => {
    expect(columnsFor(0)).toBe(1)
    expect(columnsFor(400)).toBe(1)
    expect(columnsFor(540)).toBe(2)
    expect(columnsFor(1232)).toBe(4)
  })

  it('cuts the cards into rows', () => {
    const cards = ['a', 'b', 'c', 'd', 'e']
    expect(cardsOfRow(cards, 0, 2)).toEqual(['a', 'b'])
    expect(cardsOfRow(cards, 2, 2)).toEqual(['e'])
  })

  it('asks for the next page when the sixth card from the end is on screen', () => {
    // 24 cards in 4 columns: rows 0-5; the 18th card (index 18) is in row 4.
    expect(
      needsMore({ lastRow: 3, columns: 4, count: 24, hasMore: true }),
    ).toBe(false)
    expect(
      needsMore({ lastRow: 4, columns: 4, count: 24, hasMore: true }),
    ).toBe(true)
    expect(
      needsMore({ lastRow: 5, columns: 4, count: 24, hasMore: false }),
    ).toBe(false)
    expect(
      needsMore({ lastRow: -1, columns: 4, count: 0, hasMore: true }),
    ).toBe(false)
  })
})
