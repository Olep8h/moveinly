import { describe, expect, it } from 'vitest'
import { KC, lamp, places, sofa } from './roomBudget.fixture'
import { budgetInMarket, readBudget, solveKey } from './roomSolve'

describe('solveKey', () => {
  it('stays the same when only a pin changes, so a swap solves nothing again', () => {
    const budget = 20_000 * KC
    expect(solveKey(places(), new Set(), budget, 0)).toBe(
      solveKey(places({ [sofa.id]: 'sofa-dear' }), new Set(), budget, 0),
    )
  })

  it('changes with the budget, the places left out, the candidates and the round', () => {
    const key = solveKey(places(), new Set(), 20_000 * KC, 0)
    expect(solveKey(places(), new Set(), 21_000 * KC, 0)).not.toBe(key)
    expect(solveKey(places(), new Set([lamp.id]), 20_000 * KC, 0)).not.toBe(key)
    expect(solveKey(places(), new Set(), 20_000 * KC, 1)).not.toBe(key)
    expect(solveKey(places().slice(0, 2), new Set(), 20_000 * KC, 0)).not.toBe(
      key,
    )
  })
})

describe('readBudget (Review Focus 4)', () => {
  const last = 30_000 * KC
  it.each([
    ['50 000', 50_000 * KC],
    ['50.000', 50_000 * KC],
    ['50000 Kč', 50_000 * KC],
    ['', last],
    ['abc', last],
    ['0', last],
    ['99999999999', last],
  ])('reads "%s"', (text, expected) => {
    expect(readBudget(text, 'CZK', last)).toBe(expected)
  })

  it('has nothing to keep when there was no budget', () => {
    expect(readBudget('abc', 'CZK', null)).toBeNull()
  })
})

describe('budgetInMarket (Review Focus 6)', () => {
  const czk = { amount: 3_000_000, currency: 'CZK' }

  it('takes the stored budget in the market currency', () => {
    expect(budgetInMarket(czk, 'cz')).toEqual({
      budget: 3_000_000,
      otherCurrency: null,
    })
  })

  it('leaves a budget in another currency out, never converted, and names it', () => {
    expect(budgetInMarket(czk, 'sk')).toEqual({
      budget: null,
      otherCurrency: 'CZK',
    })
  })

  it('has no budget without one, nor while the market is unknown', () => {
    expect(budgetInMarket(undefined, 'cz')).toEqual({
      budget: null,
      otherCurrency: null,
    })
    // Not even a CZK one: the market may turn out to be Slovakia's (Review Focus 6).
    expect(budgetInMarket(czk, null)).toEqual({
      budget: null,
      otherCurrency: null,
    })
  })
})
