import { describe, expect, it } from 'vitest'
import { SNUG_MARGIN, placeLimits } from '#/domain'
import { largeApartment } from '#/domain/plan/apartment.fixture'
import { cardStatusOf } from './cardStatus'
import { placeJudge, reachFor } from './placeJudge'
import type { CardSides } from './cardSides'

const flat = largeApartment(1)
const sofa = flat.items.find((item) => item.kind === 'sofa')
if (!sofa) throw new Error('the flat has no sofa')
const sides = (
  width: number | null,
  depth: number | null,
  height: number | null = 800,
): CardSides => ({ width, depth, height })
const cards = [
  sides(1500, 900),
  sides(2000, 950),
  sides(2400, 1000, 750),
  sides(1800, null),
  sides(0, 900),
  sides(3200, 1600, 2000),
]

describe('reachFor', () => {
  it('the largest width or depth among the cards, plus the margin; a side not stated counts as 1', () => {
    expect(reachFor([sides(1500, 900), sides(800, 2100)])).toBe(
      2100 + SNUG_MARGIN,
    )
    expect(reachFor([sides(null, null), sides(-5, 0)])).toBe(1 + SNUG_MARGIN)
    expect(reachFor([])).toBe(1 + SNUG_MARGIN)
  })
})

describe('placeJudge', () => {
  it("judges as `cardStatusOf` on the whole plan: the card's group and its whole status", () => {
    const judge = placeJudge(flat, sofa.id, reachFor(cards))
    const limits = placeLimits(flat, sofa.id)
    expect(judge.limits).toEqual(limits)
    for (const card of cards) {
      const whole = cardStatusOf(flat, sofa.id, card, limits)
      expect(judge.statusOf(card)).toEqual(whole)
      expect(judge.fitOf(card).status).toBe(whole.status)
    }
  })

  it('a card larger than the reach it was given is judged on a larger neighbourhood', () => {
    const judge = placeJudge(flat, sofa.id, 100)
    const large = sides(3500, 1200)
    expect(judge.statusOf(large)).toEqual(cardStatusOf(flat, sofa.id, large))
  })

  it('works each answer out once per plan version: across judges, and for cards of the same size', () => {
    const first = placeJudge(flat, sofa.id, 2000)
    const status = first.statusOf(sides(2000, 900))
    expect(first.statusOf(sides(2000, 900))).toBe(status)
    // A judge for the same plan with another reach (more pages came) reuses it.
    expect(placeJudge(flat, sofa.id, 3000).statusOf(sides(2000, 900))).toBe(
      status,
    )
    // Another version of the plan does not.
    const moved = { ...flat, items: [...flat.items] }
    const again = placeJudge(moved, sofa.id, 2000).statusOf(sides(2000, 900))
    expect(again).not.toBe(status)
    expect(again).toEqual(status)
  })

  it('an unknown stand-in: every card unknown, no limits', () => {
    const judge = placeJudge(flat, 'nothing', 2000)
    expect(judge.limits).toBeNull()
    expect(judge.fitOf(sides(2000, 900)).status).toBe('unknown')
    expect(judge.statusOf(sides(2000, 900)).status).toBe('unknown')
  })
})
