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
      activeFilters(choice, 'CZK', 'en').map(({ id, quiet }) => ({
        id,
        quiet,
      })),
    ).toEqual([
      { id: 'price', quiet: undefined },
      { id: 'palette:light', quiet: undefined },
      { id: 'material:light-wood', quiet: undefined },
      { id: 'in-stock', quiet: true },
    ])
    expect(activeFilters(choice, 'CZK', 'en')[0].label).toMatch(/^Up to /)
    expect(activeFilters(INITIAL_CHOICE, 'CZK', 'en')).toHaveLength(1)
  })

  it('takes one filter away by its chip', () => {
    expect(withoutFilter(choice, 'price')).not.toHaveProperty('maxPrice')
    expect(withoutFilter(choice, 'palette:light').palettes).toEqual([])
    expect(withoutFilter(choice, 'material:light-wood').materials).toEqual([])
    expect(withoutFilter(choice, 'in-stock').inStock).toBe(false)
    expect(changedFilterCount(choice)).toBe(3)
    expect(changedFilterCount(withoutFilter(choice, 'in-stock'))).toBe(4)
  })

  it('makes the search filters for the stand-in kinds', () => {
    expect(filtersOf(choice, ['sofa'], 'fit')).toEqual({
      kinds: ['sofa'],
      sort: 'fit',
      maxPrice: 2500000,
      palettes: ['light'],
      materials: ['light-wood'],
      inStock: true,
    })
  })
})
