import { describe, expect, it } from 'vitest'
import {
  MODEL_MAX_EDGE,
  MODEL_MAX_PIXELS,
  quarterFactor,
  quarterRects,
  sheetSizeOf,
  sourceRectOf,
  tilePlan,
} from './tiles'

const within = (size: { width: number; height: number }) => {
  expect(Math.max(size.width, size.height)).toBeLessThanOrEqual(MODEL_MAX_EDGE)
  expect(size.width * size.height).toBeLessThanOrEqual(MODEL_MAX_PIXELS)
}

describe('the four quarters (as the measurement cut them)', () => {
  it('cover the sheet with a small overlap', () => {
    expect(quarterRects({ width: 1000, height: 800 })).toEqual([
      { x: 0, y: 0, width: 550, height: 440 },
      { x: 450, y: 0, width: 550, height: 440 },
      { x: 0, y: 360, width: 550, height: 440 },
      { x: 450, y: 360, width: 550, height: 440 },
    ])
  })
  it('stay whole pixels inside the sheet on odd sizes', () => {
    for (const r of quarterRects({ width: 2575, height: 1821 })) {
      expect(Number.isInteger(r.x + r.y + r.width + r.height)).toBe(true)
      expect(r.x + r.width).toBeLessThanOrEqual(2575)
      expect(r.y + r.height).toBeLessThanOrEqual(1821)
    }
  })
})

describe('how much a quarter is enlarged', () => {
  it('fills 2576 px on the long edge within 3.75 megapixels', () => {
    const s = quarterFactor({ x: 0, y: 0, width: 1417, height: 1002 })
    expect(1417 * s).toBeLessThanOrEqual(2576)
    expect(1417 * s * 1002 * s).toBeLessThanOrEqual(3_750_000)
    expect(1417 * s * 1002 * s).toBeGreaterThan(3_700_000)
  })
  it('has no cap on a small sheet', () => {
    const s = quarterFactor({ x: 0, y: 0, width: 317, height: 190 })
    expect(s).toBeGreaterThan(3)
    expect(317 * s * 190 * s).toBeGreaterThan(3_700_000)
  })
  it('never makes a quarter smaller', () => {
    expect(quarterFactor({ x: 0, y: 0, width: 2576, height: 2000 })).toBe(1)
  })
})

describe('the sheet as sent', () => {
  it('scales a large photo down to the model limits', () => {
    const sheet = sheetSizeOf({ width: 6000, height: 4000 })
    within(sheet)
    expect(sheet.width).toBeGreaterThan(2300)
    expect(sheet.width / sheet.height).toBeCloseTo(1.5, 2)
  })
  it('scales a small picture up to them', () => {
    const sheet = sheetSizeOf({ width: 800, height: 600 })
    within(sheet)
    expect(sheet.width).toBeGreaterThan(2000)
  })
  it('keeps the long edge at 2576 for a long thin sheet', () => {
    expect(sheetSizeOf({ width: 5000, height: 1000 }).width).toBe(2576)
  })
})

describe('the tile plan', () => {
  it('has the whole sheet first, then the four quarters, all within the limits', () => {
    const { sheet, tiles } = tilePlan({ width: 4032, height: 3024 })
    expect(tiles.map((t) => t.role)).toEqual([
      'whole',
      'top-left',
      'top-right',
      'bottom-left',
      'bottom-right',
    ])
    expect(tiles[0].rect).toEqual({ x: 0, y: 0, ...sheet })
    for (const tile of tiles) within(tile)
    for (const tile of tiles.slice(1)) {
      expect(tile.width).toBeGreaterThan(tile.rect.width)
      expect(tile.rect.x + tile.rect.width).toBeLessThanOrEqual(sheet.width)
    }
  })
  it('maps a tile back onto the prepared picture', () => {
    expect(
      sourceRectOf(
        { x: 100, y: 50, width: 200, height: 100 },
        { width: 1000, height: 500 },
        { width: 2000, height: 1000 },
      ),
    ).toEqual({ x: 200, y: 100, width: 400, height: 200 })
  })
})
