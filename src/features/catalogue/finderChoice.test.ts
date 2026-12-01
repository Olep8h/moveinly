import { describe, expect, it } from 'vitest'
import {
  INITIAL_CHOICE,
  activeFilters,
  changedFilterCount,
  filtersOf,
  withoutFilter,
} from './finderChoice'

describe('the finder choice', () => {
  const choice = {
    ...INITIAL_CHOICE,
    maxPrice: 2500000,
    palettes: ['light' as const],
    materials: ['light-wood' as const],
  }

  it('shows a chip per filter in use; "in stock" quietly', () => {
    expect(
      activeFilters(choice, 'CZK', 'en', 'sofa').map(({ id, quiet }) => ({
        id,
        quiet,
      })),
    ).toEqual([
      { id: 'price', quiet: undefined },
      { id: 'palette:light', quiet: undefined },
      { id: 'material:light-wood', quiet: undefined },
      { id: 'in-stock', quiet: true },
    ])
    expect(activeFilters(choice, 'CZK', 'en', 'sofa')[0].label).toMatch(
      /^Up to /,
    )
    expect(activeFilters(INITIAL_CHOICE, 'CZK', 'en', 'sofa')).toHaveLength(1)
  })

  it('takes one filter away by its chip', () => {
    expect(withoutFilter(choice, 'price')).not.toHaveProperty('maxPrice')
    expect(withoutFilter(choice, 'palette:light').palettes).toEqual([])
    expect(withoutFilter(choice, 'material:light-wood').materials).toEqual([])
    expect(withoutFilter(choice, 'in-stock').inStock).toBe(false)
    expect(changedFilterCount(choice, 'sofa')).toBe(3)
    expect(changedFilterCount(withoutFilter(choice, 'in-stock'), 'sofa')).toBe(
      4,
    )
  })

  it('makes the search filters for the stand-in kinds', () => {
    expect(filtersOf(choice, ['sofa'], 'fit', 'sofa')).toEqual({
      kinds: ['sofa'],
      sort: 'fit',
      maxPrice: 2500000,
      palettes: ['light'],
      materials: ['light-wood'],
      inStock: true,
    })
  })

  it("shows the kind's own filter as a chip, and takes it away", () => {
    const seats = { ...INITIAL_CHOICE, minSeats: 6 }
    const chips = activeFilters(seats, 'CZK', 'en', 'table')
    expect(chips[0]).toEqual({ id: 'kind-filter', label: '6+ seats' })
    expect(changedFilterCount(seats, 'table')).toBe(1)
    expect(withoutFilter(seats, 'kind-filter').minSeats).toBeUndefined()
    expect(
      activeFilters(
        { ...INITIAL_CHOICE, mattressWidth: 1600 },
        'CZK',
        'en',
        'bed',
      )[0].label,
    ).toBe('Mattress 160 cm')
    expect(
      activeFilters(
        { ...INITIAL_CHOICE, widthBand: '80-120' },
        'CZK',
        'en',
        'wardrobe',
      )[0].label,
    ).toBe('Width 80–120 cm')
  })

  it('shows and counts no filter that does not belong to the kind', () => {
    const seats = { ...INITIAL_CHOICE, minSeats: 6 }
    expect(activeFilters(seats, 'CZK', 'en', 'bed')).toHaveLength(1)
    expect(changedFilterCount(seats, 'bed')).toBe(0)
  })

  it("sends the kind's own filter only for its kind (Review Focus 4)", () => {
    const seats = { ...INITIAL_CHOICE, minSeats: 6 }
    expect(filtersOf(seats, ['bed'], 'price-asc', 'bed')).not.toHaveProperty(
      'minSeats',
    )
    expect(filtersOf(seats, ['table'], 'price-asc', 'table')).toMatchObject({
      minSeats: 6,
    })
    // 6+ is a table's option, not a sofa's (2+, 3+, 4+).
    expect(
      filtersOf(seats, ['sofa', 'sofa_bed'], 'price-asc', 'sofa'),
    ).not.toHaveProperty('minSeats')
  })
})
