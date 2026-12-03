import { createEmptyPlan, createItem, parsePlan } from '#/domain'
import { createEditorStore } from '../state/editorStore'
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
  it('has the kinds the shop catalogue maps to', () => {
    for (const kind of [
      'sideboard',
      'pouf',
      'bench',
      'sofa_bed',
      'pendant_lamp',
    ])
      expect(CATALOGUE.map((entry) => entry.kind)).toContain(kind)
    expect(kinds('příborník')).toContain('sideboard')
    expect(kinds('rozkládací')).toContain('sofa_bed')
    expect(kinds('závěsné')).toContain('pendant_lamp')
    expect(kinds('pouf')).toContain('pouf')
    expect(kinds('lavice')).toContain('bench')
  })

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
        // The largest thing in the catalogue is a U-shaped sofa.
        expect(size).toBeLessThanOrEqual(3000)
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

  it('lists the rooms once for the editor and /catalog, with the disputed kinds settled (owner, 2026-12-03)', () => {
    expect(ITEM_CATEGORIES.map((category) => category.id)).toEqual([
      'living',
      'bedroom',
      'kitchen',
      'dining',
      'work',
      'hall',
      'bathroom',
      'lighting',
      'other',
    ])
    const categoryOf = (kind: string) =>
      CATALOGUE.find((entry) => entry.kind === kind)?.category
    expect(categoryOf('sideboard')).toBe('dining')
    expect(categoryOf('bar_stool')).toBe('kitchen')
    expect(categoryOf('shelf')).toBe('living')
    for (const lamp of [
      'floor_lamp',
      'table_lamp',
      'ceiling_lamp',
      'pendant_lamp',
    ])
      expect(categoryOf(lamp)).toBe('lighting')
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
    expect(kinds('SOFA')).toEqual([
      'sofa',
      'sofa_bed',
      'sofa_corner',
      'sofa_small',
      'sofa_u',
    ])
    expect(kinds('double')).toEqual(['bed'])
  })

  it('finds Czech names, with or without diacritics', () => {
    expect(kinds('židle')).toEqual(['chair', 'office_chair', 'bar_stool'])
    expect(kinds('zidle')).toEqual(['chair', 'office_chair', 'bar_stool'])
    expect(kinds('Šatní')).toEqual(['wardrobe', 'hall_wardrobe'])
  })

  it('finds by synonyms and by the general word for a thing', () => {
    expect(kinds('couch')).toEqual([
      'sofa',
      'sofa_bed',
      'sofa_corner',
      'sofa_small',
      'sofa_u',
    ])
    expect(kinds('gauc')).toEqual([
      'sofa',
      'sofa_bed',
      'sofa_corner',
      'sofa_small',
      'sofa_u',
    ])
    expect(kinds('postel')).toEqual(['bed', 'bed_single', 'crib', 'bunk_bed'])
  })

  it('needs every word of the query', () => {
    expect(kinds('table coffee')).toEqual(['coffee_table'])
    expect(kinds('table spaceship')).toEqual([])
  })
})

describe('the kitchen and what hangs on walls', () => {
  const byKind = (kind: string) => {
    const entry = CATALOGUE.find((candidate) => candidate.kind === kind)
    if (!entry) throw new Error(`no ${kind} in the catalogue`)
    return entry
  }

  it('has kitchen units in the standard widths', () => {
    const kitchen = CATALOGUE.filter((entry) => entry.category === 'kitchen')
    const widths = new Set(
      kitchen
        .filter((entry) => entry.kind.startsWith('kitchen_base'))
        .map((entry) => entry.width),
    )
    expect([...widths].sort((a, b) => a - b)).toEqual([400, 600, 800])
    for (const kind of [
      'kitchen_wall_60',
      'kitchen_tall',
      'kitchen_sink',
      'kitchen_hob',
      'fridge',
      'dishwasher',
    ])
      expect(kitchen.map((entry) => entry.kind)).toContain(kind)
  })

  it('makes every entry a valid item, under the default ceiling', () => {
    const items = CATALOGUE.map((entry, index) =>
      createItem({ ...templateOf(entry), x: index * 5000, y: 0 }),
    )
    const plan = parsePlan({ ...createEmptyPlan(), items })
    for (const item of plan.items)
      expect(item.elevation + item.height).toBeLessThanOrEqual(
        plan.ceilingHeight,
      )
  })

  it("hangs wall units above the worktop: a wall unit over a base unit is in nobody's way", () => {
    const wall = byKind('kitchen_wall_60')
    const base = byKind('kitchen_base_60')
    expect(wall.elevation).toBeGreaterThanOrEqual(base.height + 400)
    const store = createEditorStore()
    store.getState().addItem(templateOf(base), { x: 0, y: 0 })
    store.getState().addItem(templateOf(wall), { x: 0, y: -125 })
    // The hood goes over the hob next to it.
    store
      .getState()
      .addItem(templateOf(byKind('kitchen_hob')), { x: 600, y: 0 })
    store
      .getState()
      .addItem(templateOf(byKind('kitchen_hood')), { x: 600, y: -75 })
    expect(store.getState().collidingItemIds.size).toBe(0)
  })

  it('is found by what people call things', () => {
    expect(kinds('linka')).toContain('kitchen_base_60')
    expect(kinds('zrcadlo')).toContain('mirror')
    expect(kinds('radiator')).toContain('radiator')
    expect(kinds('tv')).toContain('tv_wall')
  })
})
