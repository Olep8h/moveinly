import { describe, expect, it } from 'vitest'
import {
  DEFAULT_KIND,
  catalogSearchSchema,
  choiceOf,
  kindOf,
  pageSortOf,
  searchOf,
  withProduct,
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
        'seats',
        'mattress',
        'wardrobe',
        'product',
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
      minSeats: undefined,
      mattressWidth: undefined,
      widthBand: undefined,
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

describe("the kind's own filter in the address (Review Focus 4)", () => {
  it('keeps a filter that belongs to the kind', () => {
    expect(parse({ kind: 'table', seats: 6 })).toEqual({
      kind: 'table',
      seats: 6,
    })
    expect(parse({ kind: 'wardrobe', wardrobe: '80-120' })).toEqual({
      kind: 'wardrobe',
      wardrobe: '80-120',
    })
    expect(parse({ kind: 'bed', mattress: 160 })).toEqual({
      kind: 'bed',
      mattress: 160,
    })
    // The default kind is a sofa: 2+, 3+ or 4+ seats.
    expect(parse({ seats: 3 })).toEqual({ seats: 3 })
  })

  it("drops a filter of another kind, or a value not among the kind's options", () => {
    expect(parse({ kind: 'bed', seats: 6 })).toEqual({ kind: 'bed' })
    expect(parse({ kind: 'table', seats: 7 })).toEqual({ kind: 'table' })
    expect(parse({ seats: 6 })).toEqual({})
    expect(parse({ kind: 'bed', mattress: 150 })).toEqual({ kind: 'bed' })
    expect(parse({ kind: 'desk', wardrobe: '80-120' })).toEqual({
      kind: 'desk',
    })
    expect(parse({ kind: 'wardrobe', wardrobe: 'huge' })).toEqual({
      kind: 'wardrobe',
    })
  })

  it('reads it into the choice in mm, and writes it back in cm', () => {
    const search = parse({ kind: 'bed', mattress: 160 })
    expect(choiceOf(search).mattressWidth).toBe(1600)
    expect(searchOf('bed', choiceOf(search))).toEqual(search)
  })

  it('leaves out a filter carried over to a kind it does not belong to', () => {
    const choice = { ...choiceOf(parse({ kind: 'table' })), minSeats: 6 }
    expect(searchOf('table', choice).seats).toBe(6)
    expect(searchOf('bed', choice)).not.toHaveProperty('seats', 6)
    expect(searchOf('bed', choice).seats).toBeUndefined()
  })
})

describe('the product in the address', () => {
  it('accepts a catalogue id and drops anything else', () => {
    expect(parse({ product: 'bonami-cz:123' })).toEqual({
      product: 'bonami-cz:123',
    })
    expect(parse({ product: '<script>' })).toEqual({})
    expect(parse({ product: 123 })).toEqual({})
  })

  it('is never written by the filters, only by opening and closing the view', () => {
    const search = parse({ kind: 'bed', product: 'bonami-cz:123' })
    expect(searchOf('bed', choiceOf(search)).product).toBeUndefined()
    expect(withProduct(parse({ kind: 'bed' }), 'bonami-cz:9').product).toBe(
      'bonami-cz:9',
    )
    expect(withProduct(search, undefined).product).toBeUndefined()
    expect(withProduct(search, undefined).kind).toBe('bed')
  })
})
