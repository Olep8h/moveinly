import { describe, expect, it } from 'vitest'
import {
  auc,
  bestPair,
  chanceOfHit,
  crossValidated,
  isHit,
  labelThreshold,
  productVector,
  styleStats,
  tierOf,
  topTwo,
  wilsonLower,
} from './styleMath'

const right = (count: number, from: number) =>
  Array.from({ length: count }, (_, index) => ({
    score: from - index * 0.01,
    right: true,
  }))

describe('style measurement maths', () => {
  it('Wilson lower bound at 80 %', () => {
    expect(wilsonLower(150, 200)).toBeCloseTo(0.7088, 3)
    expect(wilsonLower(40, 40)).toBeCloseTo(0.9606, 3)
    expect(wilsonLower(0, 0)).toBe(0)
  })

  it('a product vector is centred twice and scaled per style', () => {
    const stats = styleStats([
      [1, 2, 3, 4, 5, 6, 7, 8],
      [3, 2, 1, 4, 5, 6, 7, 8],
    ])
    const vector = productVector([1, 2, 3, 4, 5, 6, 7, 8], stats)
    expect(vector.reduce((sum, value) => sum + value, 0)).toBeCloseTo(0)
    // Columns with no spread count an sd of 1, not a division by 0.
    expect(vector.every(Number.isFinite)).toBe(true)
  })

  it('the two best styles, and a hit when either owner style is among them', () => {
    expect(topTwo([0, 5, 1, 0, 0, 0, 0, 4])).toEqual(['japandi', 'rustic'])
    expect(isHit(['boho', 'rustic'], ['japandi', 'rustic'])).toBe(true)
    expect(isHit(['boho'], ['japandi', 'rustic'])).toBe(false)
  })

  it('tiers by the lower bound', () => {
    expect(tierOf(0.75)).toEqual({
      style: 1 / 3,
      palette: 1 / 3,
      materials: 1 / 3,
    })
    expect(tierOf(0.6)).toEqual({
      style: 0.15,
      palette: 0.425,
      materials: 0.425,
    })
    expect(tierOf(0.49)).toEqual({ style: 0, palette: 0.5, materials: 0.5 })
  })

  it('the label threshold needs 30 shown and a lower bound of 0.9', () => {
    expect(labelThreshold(right(20, 1))).toBeNull()
    expect(labelThreshold(right(40, 1))).toMatchObject({
      shown: 40,
      threshold: 1 - 39 * 0.01,
    })
    const mixed = [
      ...right(35, 1),
      ...Array.from({ length: 10 }, (_, index) => ({
        score: 0.5 - index * 0.01,
        right: false,
      })),
    ]
    const found = labelThreshold(mixed)
    expect(found?.shown).toBeGreaterThanOrEqual(35)
    expect(found?.lower).toBeGreaterThanOrEqual(0.9)
  })

  it("cross-validation checks each half's threshold on the other half", () => {
    const items = Array.from({ length: 120 }, (_, index) => ({
      score: 1 - index / 120,
      right: index < 90,
    }))
    const result = crossValidated(items, 20261127)
    expect(result.folds).toHaveLength(2)
    expect(result.shown).toBe(result.folds[0].shown + result.folds[1].shown)
    expect(result.lower).toBeCloseTo(wilsonLower(result.right, result.shown))
    // Too few to fit anything: nothing shown, lower 0.
    expect(crossValidated(items.slice(0, 20), 1)).toMatchObject({
      shown: 0,
      lower: 0,
    })
  })

  it('the chance of a hit with two random styles out of eight', () => {
    expect(chanceOfHit(1)).toBeCloseTo(2 / 8)
    // 1 − C(6,2)/C(8,2)
    expect(chanceOfHit(2)).toBeCloseTo(1 - 15 / 28)
  })

  it('the best constant pair, as if every product had the same two styles', () => {
    const labels = [
      ['minimal'],
      ['minimal', 'japandi'],
      ['scandinavian'],
      ['boho'],
    ] as const
    expect(bestPair(labels.map((styles) => [...styles]))).toEqual({
      pair: ['scandinavian', 'minimal'],
      hits: 3,
    })
  })

  it('AUC: how well a score tells the products of a style from the others', () => {
    expect(auc([0.9, 0.8, 0.1, 0.2], [true, true, false, false])).toBe(1)
    expect(auc([0.1, 0.2, 0.9, 0.8], [true, true, false, false])).toBe(0)
    expect(auc([0.5, 0.5, 0.5, 0.5], [true, false, true, false])).toBe(0.5)
    expect(auc([0.5, 0.4], [true, true])).toBeNull()
  })
})
