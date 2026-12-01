import { describe, expect, it } from 'vitest'
import { CATALOGUE_KINDS } from './kinds'
import {
  MATTRESS_WIDTHS,
  SOFA_SEAT_OPTIONS,
  TABLE_SEAT_OPTIONS,
  WIDTH_BANDS,
  WIDTH_BAND_IDS,
  inWidthBand,
  kindFilterFor,
} from './kindFilters'

describe('kindFilterFor', () => {
  const expected: Record<string, string> = {
    table: 'table-seats',
    table_round: 'table-seats',
    sofa: 'sofa-seats',
    sofa_bed: 'sofa-seats',
    bed: 'mattress',
    bed_single: 'mattress',
    wardrobe: 'wardrobe-width',
  }

  it('maps every catalogue kind as listed, the rest to null', () => {
    for (const kind of CATALOGUE_KINDS)
      expect(kindFilterFor(kind)).toBe(expected[kind] ?? null)
  })

  it('corner and U sofas have no seats filter: their seats come only from the feed, which rarely has them', () => {
    expect(kindFilterFor('sofa_corner')).toBeNull()
    expect(kindFilterFor('sofa_u')).toBeNull()
  })

  it('desks, coffee tables and benches have no seats filter', () => {
    expect(kindFilterFor('desk')).toBeNull()
    expect(kindFilterFor('coffee_table')).toBeNull()
    expect(kindFilterFor('bench')).toBeNull()
    expect(kindFilterFor('generic')).toBeNull()
  })
})

describe('options', () => {
  it('seats and mattress widths', () => {
    expect(TABLE_SEAT_OPTIONS).toEqual([2, 4, 6, 8])
    expect(SOFA_SEAT_OPTIONS).toEqual([2, 3, 4])
    expect(MATTRESS_WIDTHS).toEqual([900, 1200, 1400, 1600, 1800, 2000])
  })

  it('width bands follow each other without a gap', () => {
    expect(WIDTH_BAND_IDS).toEqual(['to-80', '80-120', '120-160', 'over-160'])
    expect(WIDTH_BANDS['to-80']).toEqual({ above: null, upTo: 800 })
    expect(WIDTH_BANDS['80-120']).toEqual({ above: 800, upTo: 1200 })
    expect(WIDTH_BANDS['120-160']).toEqual({ above: 1200, upTo: 1600 })
    expect(WIDTH_BANDS['over-160']).toEqual({ above: 1600, upTo: null })
  })
})

describe('inWidthBand', () => {
  it('the upper edge is inside, the lower one is not', () => {
    expect(inWidthBand(800, 'to-80')).toBe(true)
    expect(inWidthBand(801, '80-120')).toBe(true)
    expect(inWidthBand(1200, '80-120')).toBe(true)
    expect(inWidthBand(1601, 'over-160')).toBe(true)
    expect(inWidthBand(800, '80-120')).toBe(false)
    expect(inWidthBand(1201, '80-120')).toBe(false)
    expect(inWidthBand(1600, 'over-160')).toBe(false)
  })

  it('each width is in exactly one band', () => {
    for (const width of [1, 500, 800, 801, 1200, 1201, 1600, 1601, 4000])
      expect(
        WIDTH_BAND_IDS.filter((band) => inWidthBand(width, band)),
      ).toHaveLength(1)
  })
})
