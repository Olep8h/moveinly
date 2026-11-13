import { describe, expect, it } from 'vitest'
import { ITEM_COLORS } from './palette'
import {
  CATALOGUE,
  ITEM_CATEGORIES,
  searchCatalogue,
  templateOf,
} from './catalogue'

const kinds = (query: string) =>
  searchCatalogue(CATALOGUE, query).map((entry) => entry.kind)

describe('catalogue', () => {
  it('has unique kinds, known categories, palette colours and sane sizes', () => {
    expect(new Set(CATALOGUE.map((entry) => entry.kind)).size).toBe(
      CATALOGUE.length,
    )
    const categories = ITEM_CATEGORIES.map((category) => category.id)
    const colours = ITEM_COLORS.map((colour) => colour.value)
    for (const entry of CATALOGUE) {
      expect(categories).toContain(entry.category)
      expect(colours).toContain(entry.color)
      for (const size of [entry.width, entry.depth, entry.height]) {
        expect(Number.isInteger(size)).toBe(true)
        expect(size).toBeGreaterThanOrEqual(10)
        // Everything fits under the default 2.6 m ceiling.
        expect(size).toBeLessThanOrEqual(2600)
      }
    }
  })

  it('gives shaped entries a cut that fits them', () => {
    for (const entry of CATALOGUE) {
      if (entry.shape?.kind !== 'l') continue
      expect(entry.shape.cutWidth).toBeLessThan(entry.width)
      expect(entry.shape.cutDepth).toBeLessThan(entry.depth)
    }
    expect(
      templateOf(CATALOGUE.find((e) => e.kind === 'table_round')!).shape,
    ).toEqual({ kind: 'ellipse' })
  })

  it('has something in every category', () => {
    for (const category of ITEM_CATEGORIES)
      expect(CATALOGUE.some((entry) => entry.category === category.id)).toBe(
        true,
      )
  })

  it('turns an entry into a named item template', () => {
    const sofa = CATALOGUE.find((entry) => entry.kind === 'sofa')
    if (!sofa) throw new Error('no sofa')
    expect(templateOf(sofa)).toEqual({
      kind: 'sofa',
      name: 'Sofa',
      width: 2200,
      depth: 950,
      height: 850,
      color: '#fbc1b8',
    })
  })
})

describe('searchCatalogue', () => {
  it('returns everything for an empty query', () => {
    expect(searchCatalogue(CATALOGUE, '  ')).toHaveLength(CATALOGUE.length)
  })

  it('finds by a part of the name, whatever the case', () => {
    expect(kinds('SOFA')).toEqual(['sofa', 'sofa_corner', 'sofa_small'])
    expect(kinds('double')).toEqual(['bed'])
  })

  it('finds Czech names, with or without diacritics', () => {
    expect(kinds('židle')).toEqual(['chair', 'office_chair'])
    expect(kinds('zidle')).toEqual(['chair', 'office_chair'])
    expect(kinds('Šatní')).toEqual(['wardrobe'])
  })

  it('finds by synonyms and by the general word for a thing', () => {
    expect(kinds('couch')).toEqual(['sofa', 'sofa_corner', 'sofa_small'])
    expect(kinds('gauc')).toEqual(['sofa', 'sofa_corner', 'sofa_small'])
    expect(kinds('postel')).toEqual(['bed', 'bed_single', 'crib'])
  })

  it('needs every word of the query', () => {
    expect(kinds('table coffee')).toEqual(['coffee_table'])
    expect(kinds('table spaceship')).toEqual([])
  })
})
