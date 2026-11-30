import { describe, expect, it } from 'vitest'
import {
  DEFAULT_KIND,
  catalogSearchSchema,
  choiceOf,
  kindOf,
  pageSortOf,
  searchOf,
} from './catalogSearch'

const parse = (search: Record<string, unknown>) =>
  catalogSearchSchema.parse(search)

describe('catalogSearchSchema', () => {
  it('falls back to the defaults on values a hand put there, never throws', () => {
    expect(parse({ sort: 'nope', kind: 'sofa bed', minPrice: -5 })).toEqual({})
    expect(kindOf(parse({ kind: 'sofa bed' }))).toBe(DEFAULT_KIND)
    expect(
      parse({
        sort: 'fit',
        maxPrice: 'a lot',
        palette: 'pink',
        material: { a: 1 },
        inStock: 'yes',
      }),
    ).toEqual({})
    expect(parse({})).toEqual({})
  })

  it('keeps what is known and drops the rest of a list', () => {
    expect(parse({ kind: 'bed', palette: ['light', 'pink'] })).toEqual({
      kind: 'bed',
      palette: ['light'],
    })
  })

  it('reads a single value as a list of one, once', () => {
    expect(
      parse({ palette: 'warm', material: ['wood', 'wood', 'metal'] }),
    ).toEqual({ palette: ['warm'], material: ['wood', 'metal'] })
  })

  it('keeps the page sorts, prices and "also not in stock"', () => {
    expect(
      parse({
        kind: 'wardrobe',
        sort: 'price-desc',
        minPrice: 100000,
        maxPrice: 2500000,
        inStock: false,
      }),
    ).toEqual({
      kind: 'wardrobe',
      sort: 'price-desc',
      minPrice: 100000,
      maxPrice: 2500000,
      inStock: false,
    })
  })

  it('leaves the defaults out, so the address stays short', () => {
    expect(parse({ kind: 'sofa', inStock: true, palette: [] })).toEqual({})
  })

  it('names every key, so an unchecked value of the raw search never wins', () => {
    expect(Object.keys(parse({})).sort()).toEqual(
      [
        'inStock',
        'kind',
        'material',
        'maxPrice',
        'minPrice',
        'palette',
        'sort',
      ].sort(),
    )
  })
})

describe('the search and the filters', () => {
  it('turns the address into the filters the panel controls use, and back', () => {
    const search = parse({
      kind: 'bed',
      sort: 'price-asc',
      minPrice: 500000,
      palette: ['light'],
      inStock: false,
    })
    const choice = choiceOf(search)
    expect(choice).toEqual({
      sort: 'price-asc',
      minPrice: 500000,
      maxPrice: undefined,
      palettes: ['light'],
      materials: [],
      inStock: false,
    })
    expect(searchOf(kindOf(search), choice)).toEqual(search)
  })

  it('never puts a sort the page does not offer into the address', () => {
    const choice = { ...choiceOf(parse({})), sort: 'fit' as const }
    expect(searchOf('sofa', choice).sort).toBeUndefined()
  })

  it('sorts by taste only with a profile', () => {
    expect(pageSortOf(undefined, false)).toBe('price-asc')
    expect(pageSortOf(undefined, true)).toBe('taste')
    expect(pageSortOf('taste', false)).toBe('price-asc')
    expect(pageSortOf('price-desc', true)).toBe('price-desc')
  })
})
