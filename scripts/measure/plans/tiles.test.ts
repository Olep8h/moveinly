import { describe, expect, it } from 'vitest'
import { tileRects, tileScale } from './tiles'

describe('the four quarters', () => {
  it('cover the picture with a small overlap', () => {
    const rects = tileRects(1000, 800)
    expect(rects).toEqual([
      { x: 0, y: 0, width: 550, height: 440 },
      { x: 450, y: 0, width: 550, height: 440 },
      { x: 0, y: 360, width: 550, height: 440 },
      { x: 450, y: 360, width: 550, height: 440 },
    ])
  })
  it('stay whole pixels on odd sizes', () => {
    for (const r of tileRects(2575, 1821)) {
      expect(Number.isInteger(r.x + r.y + r.width + r.height)).toBe(true)
      expect(r.x + r.width).toBeLessThanOrEqual(2575)
      expect(r.y + r.height).toBeLessThanOrEqual(1821)
    }
  })
})

describe('how much a quarter is enlarged', () => {
  it('fills 2576 px on the long edge within 3.75 megapixels', () => {
    const s = tileScale({ x: 0, y: 0, width: 1417, height: 1002 })
    expect(1417 * s).toBeLessThanOrEqual(2576)
    expect(1417 * s * 1002 * s).toBeLessThanOrEqual(3_750_000)
    expect(1417 * s * 1002 * s).toBeGreaterThan(3_700_000)
  })
  it('stops at 3 times for a small sheet', () => {
    expect(tileScale({ x: 0, y: 0, width: 260, height: 207 })).toBe(3)
  })
  it('without a cap fills the model limit on a small sheet', () => {
    const s = tileScale({ x: 0, y: 0, width: 317, height: 190 }, Infinity)
    expect(317 * s).toBeLessThanOrEqual(2576)
    expect(317 * s * 190 * s).toBeLessThanOrEqual(3_750_000)
    expect(317 * s * 190 * s).toBeGreaterThan(3_700_000)
  })
  it('never makes a quarter smaller', () => {
    expect(tileScale({ x: 0, y: 0, width: 2576, height: 2000 })).toBe(1)
  })
})
