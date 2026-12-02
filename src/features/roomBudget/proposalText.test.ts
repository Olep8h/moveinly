import { describe, expect, it } from 'vitest'
import {
  leaveOutText,
  placeText,
  priceChange,
  budgetInputText,
  currencyMark,
  rangeTop,
  refusalText,
} from './proposalText'

describe('the panel words', () => {
  it('names a place with the stand-in size in cm', () => {
    expect(placeText('Sofa', 2200, 950, 'en')).toBe('Sofa · place 220 × 95 cm')
    expect(placeText('Pohovka', 2200, 950, 'cs')).toBe(
      'Pohovka · místo 220 × 95 cm',
    )
  })

  it('writes a price change with its sign', () => {
    expect(priceChange(350_000, 'CZK', 'en')).toBe('+CZK\u00a03,500')
    expect(priceChange(-100_000, 'CZK', 'en')).toBe('−CZK\u00a01,000')
    expect(priceChange(0, 'CZK', 'en')).toBe('CZK\u00a00')
  })

  it('joins the places to leave out as a list', () => {
    expect(leaveOutText(['Floor lamp', 'Rug'], 'en')).toBe(
      'Leave out Floor lamp and Rug',
    )
    // Czech keeps "a" with the next word (a no-break space).
    expect(leaveOutText(['Lampa', 'Koberec'], 'cs')).toMatch(
      /^Vynechat: Lampa a\sKoberec$/,
    )
  })

  it('says why an apply was refused, the invalid product too', () => {
    expect(refusalText('locked', 'en')).toBe(
      'Could not be applied: the item is locked',
    )
    expect(refusalText('gone', 'en')).toBe(
      'Could not be applied: the item is no longer in the room',
    )
    expect(refusalText('products-full', 'en')).toBe(
      'Could not be applied: a plan holds at most 500 products',
    )
    expect(refusalText('invalid', 'en')).toBe(
      'Could not be applied: the plan refused this product',
    )
  })
})

describe('the budget field', () => {
  it('writes the amount as a plain number to type over', () => {
    expect(budgetInputText(3_000_000, 'CZK', 'en')).toBe('30,000')
    expect(budgetInputText(3_000_000, 'CZK', 'cs')).toMatch(/^30\s000$/)
    expect(budgetInputText(null, 'CZK', 'en')).toBe('')
  })

  it('gives the slider room above the budget and the cheapest set, in whole 10 000 Kč', () => {
    expect(rangeTop(3_000_000, null, 'CZK')).toBe(10_000_000)
    expect(rangeTop(8_000_000, null, 'CZK')).toBe(16_000_000)
    expect(rangeTop(null, 2_164_000, 'CZK')).toBe(10_000_000)
    expect(rangeTop(500_000, null, 'EUR')).toBe(1_000_000)
  })
})

describe('the field currency mark', () => {
  it('is the one prices are written with in the same language', () => {
    expect(currencyMark('CZK', 'en')).toBe('CZK')
    expect(currencyMark('CZK', 'cs')).toBe('Kč')
    expect(currencyMark('EUR', 'en')).toBe('€')
    expect(currencyMark('EUR', 'cs')).toBe('€')
  })
})
