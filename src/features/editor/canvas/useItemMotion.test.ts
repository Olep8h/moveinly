import { describe, expect, it } from 'vitest'
import { LANDING_SECONDS, landingAt } from './useItemMotion'

describe('a piece’s landing (A3)', () => {
  it('starts at 85% of its size, unseen', () => {
    expect(landingAt(0)).toEqual({ scale: 0.85, opacity: 0 })
  })

  it('goes a little past its size before it settles, in about 300 ms', () => {
    const peak = Math.max(
      ...Array.from({ length: 30 }, (_, step) => landingAt(step / 100).scale),
    )
    expect(peak).toBeGreaterThan(1)
    expect(peak).toBeLessThan(1.02)
    expect(LANDING_SECONDS).toBeCloseTo(0.3, 2)
    expect(landingAt(LANDING_SECONDS)).toEqual({ scale: 1, opacity: 1 })
  })

  it('is fully seen before it settles', () => {
    expect(landingAt(0.2).opacity).toBe(1)
    expect(landingAt(0.1).opacity).toBeGreaterThan(0.5)
  })
})
