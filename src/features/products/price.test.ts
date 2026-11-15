import { describe, expect, it } from 'vitest'
import { defaultCurrency, formatPrice, priceText } from './price'

const plain = (text: string) => text.replace(/\s/g, ' ')

describe('prices in the interface', () => {
  it('shows a price the way the language writes it', () => {
    expect(plain(formatPrice(1299900, 'CZK', 'cs'))).toBe('12 999 Kč')
    expect(plain(formatPrice(1299990, 'CZK', 'cs'))).toBe('12 999,90 Kč')
    expect(formatPrice(4999, 'EUR', 'en')).toBe('€49.99')
    expect(formatPrice(1500, 'JPY', 'en')).toBe('¥1,500')
    // Not a currency the browser knows: still readable.
    expect(formatPrice(1500, 'XX', 'en')).toBe('15 XX')
  })

  it('gives the form a plain number to edit', () => {
    expect(priceText(1299990, 'CZK')).toBe('12999.9')
    expect(priceText(1500, 'JPY')).toBe('1500')
  })

  it('starts a Czech user with crowns', () => {
    expect(defaultCurrency('cs')).toBe('CZK')
    expect(defaultCurrency('en')).toBe('EUR')
  })
})
