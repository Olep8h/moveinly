import { describe, expect, it } from 'vitest'
import {
  catalogueQueryKey,
  catalogueQueryOptions,
  defaultSort,
  searchBody,
} from './catalogueQuery'
import type { CatalogueFilters } from './catalogueQuery'

const filters: CatalogueFilters = {
  kinds: ['sofa'],
  sort: 'fit',
  palettes: [],
  materials: [],
  inStock: true,
}

describe('searchBody', () => {
  it('sends the place and the "does not fit" list, without empty lists', () => {
    const body = searchBody(
      filters,
      { maxWidth: 2000, maxDepth: 900, maxHeight: 2600 },
      true,
    )
    expect(body).toEqual({
      kinds: ['sofa'],
      sort: 'fit',
      place: { maxWidth: 2000, maxDepth: 900, maxHeight: 2600 },
      outside: true,
      inStock: true,
    })
    expect(body).not.toHaveProperty('palettes')
    expect(body).not.toHaveProperty('materials')
    expect(body).not.toHaveProperty('minPrice')
  })

  it('leaves out a side the place does not limit, and the place when there is none', () => {
    expect(searchBody(filters, { maxWidth: 1500 }, false)).toEqual({
      kinds: ['sofa'],
      sort: 'fit',
      place: { maxWidth: 1500 },
      inStock: true,
    })
    const body = searchBody({ ...filters, sort: 'price-asc' }, null, true)
    expect(body).not.toHaveProperty('place')
    expect(body).not.toHaveProperty('outside')
  })

  it('sends prices, tags, the market and the cursor when given', () => {
    expect(
      searchBody(
        {
          ...filters,
          minPrice: 0,
          maxPrice: 1_000_000,
          palettes: ['warm', 'light'],
          materials: ['wood'],
          inStock: false,
          market: 'sk',
        },
        null,
        false,
        'abc',
      ),
    ).toEqual({
      kinds: ['sofa'],
      sort: 'fit',
      minPrice: 0,
      maxPrice: 1_000_000,
      palettes: ['light', 'warm'],
      materials: ['wood'],
      inStock: false,
      market: 'sk',
      cursor: 'abc',
    })
  })
})

describe('kind filters in the body', () => {
  it('sends seats, the mattress width and the width band only when set', () => {
    expect(searchBody(filters, null, false)).not.toHaveProperty('minSeats')
    expect(
      searchBody({ ...filters, kinds: ['table'], minSeats: 6 }, null, false),
    ).toEqual({ kinds: ['table'], sort: 'fit', minSeats: 6, inStock: true })
    expect(
      searchBody(
        { ...filters, mattressWidth: 1600, widthBand: '80-120' },
        null,
        false,
      ),
    ).toMatchObject({ mattressWidth: 1600, widthBand: '80-120' })
  })

  it('a kind filter is part of the query key', () => {
    expect(
      catalogueQueryKey('u', { ...filters, minSeats: 4 }, null, false),
    ).not.toEqual(
      catalogueQueryKey('u', { ...filters, minSeats: 6 }, null, false),
    )
  })
})

describe('defaultSort', () => {
  it('is taste with a profile, else fit in the panel and the price on the page', () => {
    expect(defaultSort('panel', true)).toBe('taste')
    expect(defaultSort('panel', false)).toBe('fit')
    expect(defaultSort('page', true)).toBe('taste')
    expect(defaultSort('page', false)).toBe('price-asc')
  })
})

describe('catalogueQueryKey', () => {
  it('is the same for filters that differ only in the order of lists', () => {
    const one = catalogueQueryKey(
      'user-1',
      { ...filters, palettes: ['warm', 'light'], kinds: ['sofa', 'armchair'] },
      { maxWidth: 2000 },
      false,
    )
    const other = catalogueQueryKey(
      'user-1',
      { ...filters, palettes: ['light', 'warm'], kinds: ['armchair', 'sofa'] },
      { maxWidth: 2000 },
      false,
    )
    expect(one).toEqual(other)
    expect(one[0]).toBe('catalogue')
    expect(one[1]).toBe('user-1')
    expect(one[2]).not.toHaveProperty('cursor')
  })

  it('differs when a filter differs, so an old answer cannot land under the new key', () => {
    const before = catalogueQueryKey('user-1', filters, null, false)
    const after = catalogueQueryKey(
      'user-1',
      { ...filters, palettes: ['warm'] },
      null,
      false,
    )
    expect(before).not.toEqual(after)
  })
})

describe('catalogueQueryOptions', () => {
  it('keeps results ten minutes and does not ask again when the window gets focus', () => {
    // Feeds change once a night; a refetch of an infinite query asks for every loaded page.
    expect(catalogueQueryOptions).toEqual({
      staleTime: 10 * 60_000,
      refetchOnWindowFocus: false,
    })
  })
})
