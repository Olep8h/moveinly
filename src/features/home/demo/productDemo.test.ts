import { describe, expect, it } from 'vitest'
import { PRODUCT_DEMO_MS, PRODUCT_LINK, productDemoAt } from './productDemo'

const parts = ['picture', 'name', 'size', 'price'] as const

describe('the link’s demo on step 5', () => {
  it('lasts at most 5 s', () => {
    expect(PRODUCT_DEMO_MS).toBeLessThanOrEqual(5000)
  })

  it('starts with an empty field and no card', () => {
    const start = productDemoAt(0)
    expect(start.typed).toBe('')
    expect(start.card).toBe(0)
    for (const part of parts) expect(start[part]).toBe(0)
  })

  it('types the link letter by letter', () => {
    let before = ''
    for (let ms = 0; ms <= PRODUCT_DEMO_MS; ms += 10) {
      const { typed } = productDemoAt(ms)
      expect(PRODUCT_LINK.startsWith(typed)).toBe(true)
      expect(typed.length).toBeGreaterThanOrEqual(before.length)
      expect(typed.length - before.length).toBeLessThanOrEqual(1)
      before = typed
    }
  })

  it('fills the card only once the link is in, the picture first and the price last', () => {
    const firstSeen = (part: (typeof parts)[number] | 'card') => {
      for (let ms = 0; ms <= PRODUCT_DEMO_MS; ms += 10)
        if (productDemoAt(ms)[part] > 0) return ms
      return Infinity
    }
    let typedAt = 0
    while (productDemoAt(typedAt).typed !== PRODUCT_LINK) typedAt += 10
    expect(firstSeen('card')).toBeGreaterThan(typedAt)
    const order = parts.map(firstSeen)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(new Set(order).size).toBe(parts.length)
  })

  it('ends as the still picture: the whole link, the whole card, no caret or loading', () => {
    for (const ms of [PRODUCT_DEMO_MS, PRODUCT_DEMO_MS + 1000]) {
      const end = productDemoAt(ms)
      expect(end.typed).toBe(PRODUCT_LINK)
      expect(end.caret).toBe(false)
      expect(end.reading).toBe(0)
      expect(end.card).toBe(1)
      for (const part of parts) expect(end[part]).toBe(1)
    }
  })
})
