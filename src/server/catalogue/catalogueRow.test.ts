import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { catalogueRowOf, feedProductOf } from './catalogueRow'
import { feedEntryReader } from './feedEntries'
import { SHOPS } from './shops'
import type { CatalogueRow } from './store'

const NOW = new Date('2026-11-27T10:00:00Z')

/** Every fixture feed (named by its shop) through the readers and `catalogueRowOf`, without page sizes. */
function fixtureRows(): CatalogueRow[] {
  const rows: CatalogueRow[] = []
  for (const shop of SHOPS) {
    const reader = feedEntryReader(shop.entryTag, (entry) => {
      const product = feedProductOf(shop, entry, NOW)
      if (!product) return
      const result = catalogueRowOf(shop, product, null)
      if (result) rows.push(result.row)
    })
    reader.write(
      readFileSync(
        new URL(`./fixtures/${shop.id}.xml`, import.meta.url),
        'utf8',
      ),
    )
    reader.close()
  }
  return rows
}

const rows = fixtureRows()
const ofKinds = (...kinds: string[]) =>
  rows.filter((row) => kinds.includes(row.kind))
const sources = (list: CatalogueRow[]) => ({
  feed: list.filter((row) => row.seatsSource === 'feed').length,
  size: list.filter((row) => row.seatsSource === 'size').length,
  none: list.filter((row) => row.seats == null).length,
})

describe('fixture counts', () => {
  it('tables: 1 from the feed, 4 worked out, 2 without', () => {
    expect(sources(ofKinds('table', 'table_round'))).toEqual({
      feed: 1,
      size: 4,
      none: 2,
    })
  })

  it('sofas: 12 worked out from the width', () => {
    expect(sources(ofKinds('sofa', 'sofa_bed'))).toEqual({
      feed: 0,
      size: 12,
      none: 0,
    })
  })

  it('corner and U sofas: none (the feeds give no seat parameter)', () => {
    expect(sources(ofKinds('sofa_corner', 'sofa_u'))).toEqual({
      feed: 0,
      size: 0,
      none: 14,
    })
  })

  it('beds: 5 with a mattress width, 1 without', () => {
    const beds = ofKinds('bed', 'bed_single')
    expect(beds.filter((row) => row.mattressWidth != null)).toHaveLength(5)
    expect(beds.filter((row) => row.mattressWidth == null)).toHaveLength(1)
  })

  it('wardrobes: 7, all with a width', () => {
    const wardrobes = ofKinds('wardrobe')
    expect(wardrobes).toHaveLength(7)
    expect(wardrobes.every((row) => row.width !== null)).toBe(true)
  })

  it('other kinds have no seats and no mattress', () => {
    const others = rows.filter(
      (row) =>
        !['table', 'table_round', 'sofa', 'sofa_bed', 'sofa_corner', 'sofa_u']
          .concat(['bed', 'bed_single'])
          .includes(row.kind),
    )
    expect(others.length).toBeGreaterThan(0)
    for (const row of others) {
      expect(row.seats).toBeNull()
      expect(row.seatsSource).toBeNull()
      expect(row.mattressWidth).toBeNull()
    }
  })
})

describe('catalogueRowOf', () => {
  it("JURIEN seats 6 by the shop's word", () => {
    expect(
      rows.find((row) => row.id === 'nejlevnejsinabytek-cz:252635'),
    ).toMatchObject({ kind: 'table', seats: 6, seatsSource: 'feed' })
  })

  it('the gallery starts with the main image; details are within their caps', () => {
    for (const row of rows) {
      const images = row.images ?? []
      if (row.imageUrl) expect(images[0]).toBe(row.imageUrl)
      expect(images.length).toBeLessThanOrEqual(8)
      expect(images.every((url) => url.startsWith('https://'))).toBe(true)
      expect((row.description ?? '').length).toBeLessThanOrEqual(2000)
      expect(row.description ?? '').not.toMatch(/<\/?[a-z][^>]*>/i)
      expect((row.params ?? []).length).toBeLessThanOrEqual(40)
    }
    expect(
      rows.find((row) => row.id === 'nejlevnejsinabytek-cz:252635')?.params,
    ).toContainEqual(['Počet osob', 'pro 6 osob'])
  })

  it('an unmapped product gives null', () => {
    const shop = SHOPS[0]
    const product = {
      shopProductId: 'x',
      groupId: null,
      name: 'Dárkový poukaz',
      url: 'https://www.bonami.cz/p/x',
      imageUrl: null,
      price: 100,
      oldPrice: null,
      currency: 'CZK' as const,
      orderable: true,
      deliveryDays: null,
      category: 'Kategorie > Dárkové poukazy',
      description: '',
      colour: null,
      materials: [],
      fields: {},
      images: [],
      params: [],
    }
    expect(catalogueRowOf(shop, product, null)).toBeNull()
  })
})
