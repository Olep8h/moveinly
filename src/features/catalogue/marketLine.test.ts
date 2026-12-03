import { describe, expect, it } from 'vitest'
import { marketCurrency, marketName, pricesForText } from './marketLine'

describe('the country of the prices', () => {
  it('names the country', () => {
    expect(marketName('cz')).toBe('Czechia')
    expect(marketName('sk')).toBe('Slovakia')
  })

  it('says whose prices the catalogue shows', () => {
    expect(pricesForText('cz')).toBe('Prices for Czechia')
    expect(pricesForText('sk')).toBe('Prices for Slovakia')
  })

  it('gives the currency of the prices', () => {
    expect(marketCurrency('cz')).toBe('CZK')
    expect(marketCurrency('sk')).toBe('EUR')
  })
})
