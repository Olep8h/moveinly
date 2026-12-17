import { describe, expect, it } from 'vitest'
import { picking } from './answersV2.fixture'
import { MAX_DUELS, duelPhotos, nextDuel, rankStyles } from './duels'
import type { Duel } from './duels'
import type { TasteStyleId } from './styles'

const won = (a: TasteStyleId, b: TasteStyleId, winner: TasteStyleId): Duel => ({
  pair: [a, b],
  winner,
})

describe('nextDuel', () => {
  it('asks nothing when the first style is clearly ahead', () => {
    expect(nextDuel(picking({ boho: 4, rustic: 2 }), [])).toBeNull()
  })

  it('asks about the first two when one pick or less is between them', () => {
    expect(nextDuel(picking({ boho: 3, rustic: 2 }), [])).toEqual([
      'boho',
      'rustic',
    ])
    expect(nextDuel(picking({ boho: 3, rustic: 3 }), [])).toEqual([
      'boho',
      'rustic',
    ])
  })

  it('asks nothing when too little was picked to tell', () => {
    expect(nextDuel(picking({ boho: 1, rustic: 1 }), [])).toBeNull()
    expect(nextDuel(picking({}), [])).toBeNull()
  })

  it('stops after one when it settled the first place', () => {
    const picks = picking({ boho: 3, rustic: 2 })
    expect(nextDuel(picks, [won('boho', 'rustic', 'boho')])).toBeNull()
  })

  it('asks again while the first two are still close', () => {
    const picks = picking({ boho: 2, rustic: 2 })
    expect(nextDuel(picks, [won('boho', 'rustic', 'rustic')])).toEqual([
      'rustic',
      'boho',
    ])
  })

  it('brings in a third style that is now second', () => {
    const picks = picking({ boho: 2, rustic: 2, classic: 2 })
    expect(nextDuel(picks, [won('boho', 'classic', 'classic')])).toEqual([
      'classic',
      'rustic',
    ])
  })

  it('settles the second place when a third style equals the second', () => {
    // After the round of two: boho 4 of 5, rustic 2 of 5, japandi and classic 2 of 4 each.
    const picks = picking({ boho: 3, rustic: 2, classic: 2, japandi: 2 })
    expect(nextDuel(picks, [won('boho', 'rustic', 'boho')])).toEqual([
      'japandi',
      'classic',
    ])
    // With one of them alone there is nothing left to settle.
    const clear = picking({ boho: 3, rustic: 2, classic: 2 })
    expect(nextDuel(clear, [won('boho', 'rustic', 'boho')])).toBeNull()
  })

  it(`asks ${MAX_DUELS} times at most`, () => {
    const picks = picking({ boho: 2, rustic: 2 })
    expect(
      nextDuel(picks, [
        won('boho', 'rustic', 'rustic'),
        won('rustic', 'boho', 'boho'),
      ]),
    ).toBeNull()
  })
})

describe('rankStyles', () => {
  it('counts a round of two as one more showing, and a pick for its winner', () => {
    const ranked = rankStyles(picking({ boho: 2, rustic: 2 }), [
      won('boho', 'rustic', 'rustic'),
    ])
    expect(ranked[0].style).toBe('rustic')
    expect(ranked[0].score).toBeCloseTo(3 / 5)
    expect(ranked[1].style).toBe('boho')
    expect(ranked[1].score).toBeCloseTo(2 / 5)
  })

  it('puts the winner of the last round of two first when they end equal', () => {
    const ranked = rankStyles(picking({ boho: 2, rustic: 2 }), [
      won('boho', 'rustic', 'boho'),
      won('boho', 'rustic', 'rustic'),
    ])
    expect(ranked.slice(0, 2).map(({ style }) => style)).toEqual([
      'rustic',
      'boho',
    ])
    expect(ranked[0].score).toBeCloseTo(ranked[1].score)
  })
})

describe('duelPhotos', () => {
  it('shows the other photo of a style that comes up again', () => {
    const first = duelPhotos(['boho', 'rustic'], [])
    expect(first.map((photo) => photo.style)).toEqual(['boho', 'rustic'])
    const again = duelPhotos(
      ['rustic', 'classic'],
      [won('boho', 'rustic', 'rustic')],
    )
    expect(again[0].style).toBe('rustic')
    expect(again[0].id).not.toBe(first[1].id)
  })
})
