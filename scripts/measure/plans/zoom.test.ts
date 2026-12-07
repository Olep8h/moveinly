import { describe, expect, it } from 'vitest'
import { clampRect } from './zoom'

describe('the zoom rectangle', () => {
  it('stays inside the picture', () => {
    expect(
      clampRect({ x: -50, y: 900, width: 400, height: 400 }, 1000, 1000),
    ).toEqual({ x: 0, y: 600, width: 400, height: 400 })
  })
  it('is at least 64 px a side, and rounded', () => {
    expect(
      clampRect({ x: 10.4, y: 10.6, width: 3, height: 20 }, 1000, 1000),
    ).toEqual({ x: 10, y: 11, width: 64, height: 64 })
  })
  it('is never larger than the picture', () => {
    expect(
      clampRect({ x: 0, y: 0, width: 5000, height: 50 }, 1000, 800),
    ).toEqual({ x: 0, y: 0, width: 1000, height: 64 })
  })
})
