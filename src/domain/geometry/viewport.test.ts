import { describe, expect, it } from 'vitest'
import {
  MAX_SCALE,
  MIN_SCALE,
  fitViewport,
  mmToPx,
  pxToMm,
  zoomAt,
} from './viewport'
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

describe('fitViewport', () => {
  const box = { minX: 0, minY: 0, maxX: 8000, maxY: 4000 }
  const canvas = { width: 1000, height: 800 }
  const noInsets = { left: 0, right: 0, top: 0, bottom: 0 }

  it('scales the box to fill the canvas and centres it', () => {
    const viewport = fitViewport(box, canvas, noInsets, { maxScale: 2 })
    // The width decides: 1000 px for 8000 mm.
    expect(viewport.scale).toBeCloseTo(0.125)
    expect(mmToPx({ x: 4000, y: 2000 }, viewport)).toEqual({ x: 500, y: 400 })
  })

  it('keeps the box clear of the panels', () => {
    const insets = { left: 300, right: 200, top: 100, bottom: 100 }
    const viewport = fitViewport(box, canvas, insets, { maxScale: 2 })
    // 500 px of free width for 8000 mm; the middle of the free area is at (550, 400).
    expect(viewport.scale).toBeCloseTo(0.0625)
    expect(mmToPx({ x: 4000, y: 2000 }, viewport)).toEqual({ x: 550, y: 400 })
  })

  it('does not zoom in past the given scale for a small plan', () => {
    const small = { minX: 0, minY: 0, maxX: 500, maxY: 500 }
    expect(fitViewport(small, canvas, noInsets, { maxScale: 0.2 }).scale).toBe(
      0.2,
    )
  })

  it('copes with a box without size and with a canvas smaller than the panels', () => {
    const point = { minX: 100, minY: 100, maxX: 100, maxY: 100 }
    const viewport = fitViewport(point, canvas, noInsets, { maxScale: 0.1 })
    expect(viewport.scale).toBe(0.1)
    expect(mmToPx({ x: 100, y: 100 }, viewport)).toEqual({ x: 500, y: 400 })

    const cramped = { left: 600, right: 600, top: 0, bottom: 0 }
    expect(
      fitViewport(box, canvas, cramped, { maxScale: 2 }).scale,
    ).toBeGreaterThanOrEqual(MIN_SCALE)
  })
})
