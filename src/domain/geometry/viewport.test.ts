import { describe, expect, it } from 'vitest'
import { MAX_SCALE, MIN_SCALE, mmToPx, pxToMm, zoomAt } from './viewport'
import type { Viewport } from './viewport'

const VIEW: Viewport = { scale: 0.1, offsetX: 100, offsetY: 50 }
const CURSOR = { x: 320, y: 240 }

function expectAnchorFixed(before: Viewport, after: Viewport): void {
  const anchorBefore = pxToMm(CURSOR, before)
  const anchorAfter = pxToMm(CURSOR, after)
  expect(anchorAfter.x).toBeCloseTo(anchorBefore.x, 6)
  expect(anchorAfter.y).toBeCloseTo(anchorBefore.y, 6)
}

describe('mmToPx / pxToMm', () => {
  it('scales and shifts', () => {
    expect(mmToPx({ x: 1000, y: 2000 }, VIEW)).toEqual({ x: 200, y: 250 })
  })

  it('are inverse of each other', () => {
    const mm = pxToMm({ x: 200, y: 250 }, VIEW)
    expect(mm.x).toBeCloseTo(1000, 9)
    expect(mm.y).toBeCloseTo(2000, 9)
  })
})

describe('zoomAt', () => {
  it('changes the scale by the factor and keeps the point under the cursor fixed', () => {
    const zoomed = zoomAt(VIEW, CURSOR, 2)
    expect(zoomed.scale).toBeCloseTo(0.2, 12)
    expectAnchorFixed(VIEW, zoomed)
  })

  it('zooms out', () => {
    const zoomed = zoomAt(VIEW, CURSOR, 0.5)
    expect(zoomed.scale).toBeCloseTo(0.05, 12)
    expectAnchorFixed(VIEW, zoomed)
  })

  it('clamps to the scale limits, still anchored', () => {
    const zoomedIn = zoomAt(VIEW, CURSOR, 1000)
    expect(zoomedIn.scale).toBe(MAX_SCALE)
    expectAnchorFixed(VIEW, zoomedIn)

    const zoomedOut = zoomAt(VIEW, CURSOR, 0.0001)
    expect(zoomedOut.scale).toBe(MIN_SCALE)
    expectAnchorFixed(VIEW, zoomedOut)
  })

  it.each([0, -1, NaN, Infinity])('ignores a factor of %s', (factor) => {
    expect(zoomAt(VIEW, CURSOR, factor)).toBe(VIEW)
  })

  it('does not mutate the input', () => {
    zoomAt(VIEW, CURSOR, 2)
    expect(VIEW).toEqual({ scale: 0.1, offsetX: 100, offsetY: 50 })
  })
})
