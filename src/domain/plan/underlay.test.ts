import { describe, expect, it } from 'vitest'
import { underlaySchema } from './schema'
import { calibrateUnderlay, placeUnderlay, underlayBounds } from './underlay'
import type { Underlay } from './schema'

const IMAGE = { width: 2000, height: 1000 }
const UNDERLAY: Underlay = {
  imageId: 'img',
  x: 1000,
  y: 500,
  mmPerPixel: 5,
  opacity: 0.5,
  locked: false,
}

describe('placeUnderlay', () => {
  it('centres the image and scales it to the wanted width', () => {
    const underlay = placeUnderlay({
      imageId: 'img',
      image: IMAGE,
      centre: { x: 0, y: 0 },
      maxWidthMm: 10000,
      maxHeightMm: 8000,
    })
    expect(underlay).toEqual({
      imageId: 'img',
      x: -5000,
      y: -2500,
      mmPerPixel: 5,
      opacity: 0.5,
      locked: false,
    })
    expect(underlaySchema.safeParse(underlay).success).toBe(true)
  })

  it('fits a tall image by its height', () => {
    const underlay = placeUnderlay({
      imageId: 'img',
      image: { width: 1000, height: 4000 },
      centre: { x: 100, y: 100 },
      maxWidthMm: 10000,
      maxHeightMm: 8000,
    })
    expect(underlay.mmPerPixel).toBe(2)
    expect(underlayBounds(underlay, { width: 1000, height: 4000 })).toEqual({
      x: -900,
      y: -3900,
      width: 2000,
      height: 8000,
    })
  })

  it('stores integer millimetres for an odd size', () => {
    const underlay = placeUnderlay({
      imageId: 'img',
      image: { width: 333, height: 127 },
      centre: { x: 0.4, y: 0.4 },
      maxWidthMm: 1000,
      maxHeightMm: 1000,
    })
    expect(Number.isInteger(underlay.x)).toBe(true)
    expect(Number.isInteger(underlay.y)).toBe(true)
    expect(underlaySchema.safeParse(underlay).success).toBe(true)
  })
})

describe('underlayBounds', () => {
  it('gives the area the image covers on the plan', () => {
    expect(underlayBounds(UNDERLAY, IMAGE)).toEqual({
      x: 1000,
      y: 500,
      width: 10000,
      height: 5000,
    })
  })
})

describe('calibrateUnderlay', () => {
  it('rescales so the two marked points are the given distance apart', () => {
    // 2000 mm apart on the plan now, really 4000 mm: everything doubles.
    const calibrated = calibrateUnderlay(
      UNDERLAY,
      { x: 3000, y: 2000 },
      { x: 5000, y: 2000 },
      4000,
    )
    expect(calibrated?.mmPerPixel).toBe(10)
  })

  it('keeps the first marked point where it is', () => {
    const a = { x: 3000, y: 2000 }
    const calibrated = calibrateUnderlay(
      UNDERLAY,
      a,
      { x: 5000, y: 2000 },
      4000,
    )
    // Before: a is 400 px right and 300 px below the image corner. It must still be.
    expect(calibrated).toMatchObject({ x: 3000 - 400 * 10, y: 2000 - 300 * 10 })
  })

  it('works for a diagonal measurement and shrinking', () => {
    const calibrated = calibrateUnderlay(
      UNDERLAY,
      { x: 1000, y: 500 },
      { x: 4000, y: 4500 },
      2500,
    )
    expect(calibrated?.mmPerPixel).toBeCloseTo(2.5, 12)
    expect(calibrated).toMatchObject({ x: 1000, y: 500 })
  })

  it('locks the image and keeps the rest', () => {
    const calibrated = calibrateUnderlay(
      UNDERLAY,
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      1000,
    )
    expect(calibrated).toMatchObject({
      imageId: 'img',
      opacity: 0.5,
      locked: true,
    })
    expect(underlaySchema.safeParse(calibrated).success).toBe(true)
  })

  it('returns null when the measurement is unusable', () => {
    const a = { x: 0, y: 0 }
    expect(calibrateUnderlay(UNDERLAY, a, a, 1000)).toBeNull()
    expect(calibrateUnderlay(UNDERLAY, a, { x: 1000, y: 0 }, 0)).toBeNull()
    expect(calibrateUnderlay(UNDERLAY, a, { x: 1000, y: 0 }, -5)).toBeNull()
    expect(calibrateUnderlay(UNDERLAY, a, { x: 1000, y: 0 }, NaN)).toBeNull()
  })
})
