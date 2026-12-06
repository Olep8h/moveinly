import { describe, expect, it } from 'vitest'
import { CATALOGUE_DEMO_MS, catalogueDemoAt } from './catalogueDemo'

describe('the catalogue’s demo on step 6', () => {
  it('lasts at most 5 s', () => {
    expect(CATALOGUE_DEMO_MS).toBeLessThanOrEqual(5000)
  })

  it('shows the place, then the cards one after the other, then picks the first', () => {
    const firstAt = (test: (ms: number) => boolean) => {
      for (let ms = 0; ms <= CATALOGUE_DEMO_MS; ms += 10)
        if (test(ms)) return ms
      return Infinity
    }
    const place = firstAt((ms) => catalogueDemoAt(ms).place > 0)
    const first = firstAt((ms) => catalogueDemoAt(ms).cards[0] > 0)
    const second = firstAt((ms) => catalogueDemoAt(ms).cards[1] > 0)
    const chosen = firstAt((ms) => catalogueDemoAt(ms).chosen)
    expect(place).toBeLessThan(first)
    expect(first).toBeLessThan(second)
    expect(chosen).toBeGreaterThan(
      firstAt((ms) => catalogueDemoAt(ms).cards[1] === 1),
    )
    expect(catalogueDemoAt(0).chosen).toBe(false)
  })

  it('a cursor presses the first card as it is picked, and is gone at the end', () => {
    let pressedAt = -1
    for (let ms = 0; ms <= CATALOGUE_DEMO_MS && pressedAt < 0; ms += 10)
      if (catalogueDemoAt(ms).cursor?.pressed) pressedAt = ms
    expect(pressedAt).toBeGreaterThan(0)
    expect(catalogueDemoAt(pressedAt + 300).chosen).toBe(true)
    expect(catalogueDemoAt(CATALOGUE_DEMO_MS).cursor).toBeNull()
  })

  it('ends as the still picture', () => {
    for (const ms of [CATALOGUE_DEMO_MS, CATALOGUE_DEMO_MS + 1000]) {
      const end = catalogueDemoAt(ms)
      expect(end.place).toBe(1)
      expect(end.cards).toEqual([1, 1])
      expect(end.chosen).toBe(true)
      expect(end.cursor).toBeNull()
    }
  })
})
