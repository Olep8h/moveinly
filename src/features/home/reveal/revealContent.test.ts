import { describe, expect, it } from 'vitest'
import { countedValue, revealContent as content } from './revealContent'

/** The page's text with ordinary spaces (Intl puts no-break ones between digits and before Kč). */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')

function revealContent(locale: string) {
  const shown = content(locale)
  return {
    ...shown,
    width: plain(shown.width),
    depth: plain(shown.depth),
    areas: shown.areas.map(plain),
    price: plain(shown.price),
    budget: plain(shown.budget),
    spent: (progress: number) => plain(shown.spent(progress)),
  }
}

describe('what the home page’s plan says (H1)', () => {
  it('writes sizes, areas and money as the page’s language does', () => {
    const en = revealContent('en')
    expect(en.width).toBe('9.00 m')
    expect(en.depth).toBe('6.00 m')
    expect(en.areas).toEqual([
      '19.40 m²',
      '12.70 m²',
      '7.30 m²',
      '9.10 m²',
      '5.50 m²',
    ])
    expect(en.price).toBe('€749')
    expect(en.spent(1)).toBe('€1,850')
    expect(en.budget).toBe('€2,400')

    const cs = revealContent('cs')
    expect(cs.width).toBe('9,00 m')
    expect(cs.areas[0]).toBe('19,40 m²')
    expect(cs.price).toBe('18 990 Kč')
    expect(cs.spent(1)).toBe('46 200 Kč')
    expect(cs.budget).toBe('60 000 Kč')
  })

  it('fills the bar as far as the money spent goes', () => {
    expect(revealContent('cs').filled).toBeCloseTo(0.77, 2)
    expect(revealContent('en').filled).toBeCloseTo(0.77, 2)
  })

  it('counts the sum up in whole steps, never past it', () => {
    const cs = revealContent('cs')
    expect(cs.spent(0)).toBe('0 Kč')
    expect(cs.spent(0.5)).toBe('23 100 Kč')
    expect(cs.spent(1.04)).toBe('46 200 Kč')
  })

  it('counts a size up to its value', () => {
    expect(countedValue(9000, 0)).toBe(0)
    expect(countedValue(9000, 0.5)).toBe(4500)
    expect(countedValue(9000, 1.2)).toBe(9000)
  })
})
