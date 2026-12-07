import { describe, expect, it } from 'vitest'
import {
  FULL_CROP,
  MAX_PREPARED_EDGE,
  MAX_PREPARED_PIXELS,
  MIN_CROP_SHARE,
  cropKeyDelta,
  cropPixels,
  isFullCrop,
  looksSideways,
  moveCropEdge,
  preparedFrame,
  setCropEdge,
  turn,
  turnCrop,
  turnTransform,
  turnedSize,
} from './prepare'

const apply = ([a, b, c, d, e, f]: number[], p: { x: number; y: number }) => ({
  x: a * p.x + c * p.y + e,
  y: b * p.x + d * p.y + f,
})

describe('turning', () => {
  it('goes round in quarter turns both ways', () => {
    expect(turn(0, 1)).toBe(1)
    expect(turn(3, 1)).toBe(0)
    expect(turn(0, -1)).toBe(3)
  })
  it('swaps the sides on a quarter turn', () => {
    expect(turnedSize({ width: 40, height: 30 }, 1)).toEqual({
      width: 30,
      height: 40,
    })
    expect(turnedSize({ width: 40, height: 30 }, 2)).toEqual({
      width: 40,
      height: 30,
    })
  })
  it('draws every corner of the picture onto a corner of the turned frame', () => {
    const source = { width: 40, height: 30 }
    for (const turns of [0, 1, 2, 3] as const) {
      const frame = turnedSize(source, turns)
      const corners = [
        { x: 0, y: 0 },
        { x: 40, y: 0 },
        { x: 0, y: 30 },
        { x: 40, y: 30 },
      ].map((p) => apply(turnTransform(source, turns), p))
      for (const corner of corners) {
        expect([0, frame.width]).toContain(corner.x)
        expect([0, frame.height]).toContain(corner.y)
      }
    }
  })
  it('puts the top-left corner top-right after one clockwise turn', () => {
    expect(
      apply(turnTransform({ width: 40, height: 30 }, 1), { x: 0, y: 0 }),
    ).toEqual({
      x: 30,
      y: 0,
    })
  })
  it('turns the crop with the picture, and back', () => {
    const crop = { left: 0.1, top: 0.2, right: 0.7, bottom: 0.9 }
    const turned = turnCrop(crop, 1)
    expect(turned.left).toBeCloseTo(0.1)
    expect(turned.top).toBeCloseTo(0.1)
    expect(turned.right).toBeCloseTo(0.8)
    expect(turned.bottom).toBeCloseTo(0.7)
    const back = turnCrop(turned, -1)
    for (const edge of ['left', 'top', 'right', 'bottom'] as const)
      expect(back[edge]).toBeCloseTo(crop[edge])
    expect(
      turnCrop(turnCrop(turnCrop(turnCrop(crop, 1), 1), 1), 1).left,
    ).toBeCloseTo(0.1)
  })
  it('hints at a picture on its side only before it is turned', () => {
    expect(looksSideways({ width: 3000, height: 4000 }, 0)).toBe(true)
    expect(looksSideways({ width: 3000, height: 4000 }, 1)).toBe(false)
    expect(looksSideways({ width: 4000, height: 3000 }, 0)).toBe(false)
  })
  it('never hints at a page of a PDF, which is upright as printed', () => {
    expect(looksSideways({ width: 3000, height: 4000 }, 0, 'pdf')).toBe(false)
    expect(looksSideways({ width: 3000, height: 4000 }, 0, 'photo')).toBe(true)
  })
})

describe('cropping', () => {
  it('keeps an edge inside the picture and the crop wide enough', () => {
    expect(setCropEdge(FULL_CROP, 'left', -0.2).left).toBe(0)
    expect(setCropEdge(FULL_CROP, 'left', 0.95).left).toBeCloseTo(
      1 - MIN_CROP_SHARE,
    )
    const narrow = setCropEdge(FULL_CROP, 'right', 0.5)
    expect(setCropEdge(narrow, 'left', 0.48).left).toBeCloseTo(0.4)
  })
  it('moves an edge with the arrow keys along its own axis only', () => {
    expect(cropKeyDelta('left', 'ArrowRight', false)).toBeCloseTo(0.01)
    expect(cropKeyDelta('left', 'ArrowRight', true)).toBeCloseTo(0.1)
    expect(cropKeyDelta('top', 'ArrowRight', false)).toBeNull()
    expect(cropKeyDelta('bottom', 'ArrowUp', false)).toBeCloseTo(-0.01)
    expect(moveCropEdge(FULL_CROP, 'top', 0.05).top).toBeCloseTo(0.05)
  })
  it('knows the whole picture', () => {
    expect(isFullCrop(FULL_CROP)).toBe(true)
    expect(isFullCrop({ ...FULL_CROP, left: 0.01 })).toBe(false)
  })
  it('gives whole pixels of the turned picture', () => {
    expect(
      cropPixels(
        { width: 1000, height: 500 },
        { left: 0.1, top: 0.2, right: 0.6, bottom: 1 },
      ),
    ).toEqual({ x: 100, y: 100, width: 500, height: 400 })
  })
})

describe('the prepared picture', () => {
  it('keeps a picture of a usual size as it is', () => {
    const frame = preparedFrame({ width: 3000, height: 2000 }, 0, FULL_CROP)
    expect(frame.scale).toBe(1)
    expect(frame.size).toEqual({ width: 3000, height: 2000 })
  })
  it('makes a very large photo smaller', () => {
    const frame = preparedFrame({ width: 8000, height: 6000 }, 1, FULL_CROP)
    expect(frame.scale).toBeLessThan(1)
    expect(Math.max(frame.size.width, frame.size.height)).toBeLessThanOrEqual(
      MAX_PREPARED_EDGE,
    )
    expect(frame.size.width * frame.size.height).toBeLessThanOrEqual(
      MAX_PREPARED_PIXELS,
    )
    expect(frame.size.height).toBeGreaterThan(frame.size.width)
  })
})
