import { PGlite } from '@electric-sql/pglite'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { tasteMatch } from '#/domain'
import { catalogueProducts } from '#/db/schema'
import {
  SearchRefused,
  filtersKey,
  searchProducts,
  searchQuerySchema,
} from './search'
import { finishRun, upsertProducts } from './store'
import type { TasteProfile } from '#/domain'
import type { CatalogueRow } from './store'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb
const T0 = new Date('2026-11-27T02:00:00Z')

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

const profile: TasteProfile = {
  quizVersion: 1,
  styles: {
    scandinavian: 0.2,
    japandi: 1,
    minimal: 0.5,
    'mid-century': 0,
    industrial: 0.1,
    boho: 0,
    classic: 0,
    rustic: 0.4,
  },
  palettes: { light: 0.8, neutral: 0.5, warm: 0.2, dark: 0, colourful: 0 },
  materials: { 'light-wood': 0.9, fabric: 0.6, metal: 0.1 },
}

const product = (
  id: string,
  extra: Partial<CatalogueRow> = {},
): CatalogueRow => ({
  id: `bonami-cz:${id}`,
  shop: 'bonami-cz',
  market: 'cz',
  groupId: null,
  name: `Sofa ${id}`,
  url: `https://www.bonami.cz/p/${id}`,
  imageUrl: null,
  price: 1000000,
  oldPrice: null,
  currency: 'CZK',
  available: true,
  deliveryDays: null,
  kind: 'sofa',
  shopCategory: '',
  width: 2000,
  depth: 900,
  height: 800,
  sizeSources: { width: 'feed', depth: 'feed', height: 'feed' },
  colour: null,
  materials: [],
  palette: null,
  tagMaterials: [],
  tagSource: null,
  ...extra,
})
async function tag(
  id: string,
  tags: {
    style: string | null
    secondStyle?: string | null
    palette?: string | null
    tagMaterials?: string[]
  },
) {
  await db
    .update(catalogueProducts)
    .set({ secondStyle: null, palette: null, tagMaterials: [], ...tags })
    .where(eq(catalogueProducts.id, `bonami-cz:${id}`))
}
const query = (input: Record<string, unknown>) => ({
  ...searchQuerySchema.parse({ kinds: ['sofa'], ...input }),
  market: (input.market as 'cz' | 'sk' | undefined) ?? 'cz',
})
const ids = (results: Array<{ id: string }>) =>
  results.map((result) => result.id.split(':')[1])

describe('searchProducts', () => {
  it('only the market, orderable, and not removed', async () => {
    await upsertProducts(
      db,
      [
        product('here'),
        product('sk', { market: 'sk', shop: 'bonami-sk', id: 'bonami-sk:sk' }),
        product('away', { available: false }),
        product('gone'),
        product('chair', { kind: 'chair' }),
      ],
      T0,
    )
    await upsertProducts(
      db,
      [
        product('here'),
        product('away', { available: false }),
        product('chair', { kind: 'chair' }),
      ],
      new Date(T0.getTime() + 1000),
    )
    await finishRun(db, {
      shop: 'bonami-cz',
      startedAt: new Date(T0.getTime() + 1000),
      finishedAt: new Date(T0.getTime() + 2000),
      complete: true,
      counts: {
        seen: 3,
        created: 0,
        changed: 0,
        unmapped: 0,
        withoutSize: 0,
        unreadable: 0,
      },
    })
    const { results } = await searchProducts(db, query({}), null)
    expect(ids(results)).toEqual(['here'])
    const all = await searchProducts(db, query({ inStock: false }), null)
    expect(ids(all.results).sort()).toEqual(['away', 'here'])
    expect(
      all.results.find((result) => result.id.endsWith(':away'))?.available,
    ).toBe(false)
  })

  it('size limits: tier 1 before tier 2, no needed side left out, a known side over a limit left out', async () => {
    await upsertProducts(
      db,
      [
        product('fits', { width: 1800, depth: 900, price: 900000 }),
        product('maybe', { width: 1900, depth: null, price: 100 }),
        product('unknown', { width: null, depth: null }),
        product('wide', { width: 2100, depth: 900 }),
      ],
      T0,
    )
    const { results } = await searchProducts(
      db,
      query({ place: { maxWidth: 2000, maxDepth: 1000 } }),
      null,
    )
    expect(ids(results)).toEqual(['fits', 'maybe'])
    expect(results.map((result) => [result.tier, result.unknownSides])).toEqual(
      [
        [1, []],
        [2, ['depth']],
      ],
    )
  })

  it("taste order by palette and materials; an untagged product sits by the profile's means; ties by price", async () => {
    await upsertProducts(
      db,
      [
        product('cheap', { price: 100 }),
        product('dear', { price: 200 }),
        product('industrial', { price: 300 }),
        product('japandi', { price: 400 }),
      ],
      T0,
    )
    await tag('industrial', { style: 'industrial', palette: 'dark' })
    await tag('japandi', {
      style: 'japandi',
      palette: 'light',
      tagMaterials: ['light-wood'],
    })
    const { results } = await searchProducts(
      db,
      query({ sort: 'taste' }),
      profile,
    )
    expect(ids(results)).toEqual(['japandi', 'cheap', 'dear', 'industrial'])
    expect(results[1].score).toBeCloseTo(
      0.15 * 0.5 + 0.425 * 0.3 + 0.425 * ((0.9 + 0.6 + 0.1) / 3),
      6,
    )
  })

  it('without a profile, by price', async () => {
    await upsertProducts(
      db,
      [product('b', { price: 200 }), product('a', { price: 100 })],
      T0,
    )
    await tag('b', { style: 'japandi' })
    const { results } = await searchProducts(db, query({}), null)
    expect(ids(results)).toEqual(['a', 'b'])
  })

  it('one result per group; the variant shown follows the sort', async () => {
    await upsertProducts(
      db,
      [
        product('v1', { groupId: 'bonami-cz:g', width: 2000, price: 300 }),
        product('v2', { groupId: 'bonami-cz:g', width: 2400, price: 200 }),
        product('solo', { price: 500 }),
      ],
      T0,
    )
    const all = await searchProducts(db, query({}), null)
    expect(ids(all.results)).toEqual(['v2', 'solo'])
    expect(all.results[0].variantCount).toBe(2)
    const dear = await searchProducts(db, query({ sort: 'price-desc' }), null)
    expect(ids(dear.results)).toEqual(['solo', 'v1'])
    const narrow = await searchProducts(
      db,
      query({ place: { maxWidth: 2200 } }),
      null,
    )
    expect(ids(narrow.results)).toEqual(['v1', 'solo'])
    expect(narrow.results[0].variantCount).toBe(1)
  })

  it("a product whose id is another's group id is not hidden", async () => {
    await upsertProducts(
      db,
      [
        product('842858', { price: 100 }),
        product('v', { groupId: 'bonami-cz:842858', price: 200 }),
      ],
      T0,
    )
    const { results } = await searchProducts(db, query({}), null)
    expect(ids(results)).toEqual(['842858', 'v'])
  })

  it('the cursor gives the next page without repeats', async () => {
    await upsertProducts(
      db,
      ['a', 'b', 'c', 'd', 'e'].map((id, index) =>
        product(id, { price: 100 * (index % 2) }),
      ),
      T0,
    )
    const seen: string[] = []
    let cursor: string | undefined
    for (let page = 0; page < 4; page++) {
      const { results, nextCursor } = await searchProducts(
        db,
        query({ sort: 'taste', limit: 2, cursor }),
        profile,
      )
      seen.push(...ids(results))
      if (nextCursor === null) break
      cursor = nextCursor
    }
    expect(seen).toEqual(['a', 'c', 'e', 'b', 'd'])
  })

  it('the SQL score equals tasteMatch on every row', async () => {
    const tags = [
      {
        style: 'japandi',
        secondStyle: 'minimal',
        palette: 'light',
        tagMaterials: ['light-wood', 'metal'],
      },
      {
        style: 'rustic',
        secondStyle: null,
        palette: 'warm',
        tagMaterials: ['fabric'],
      },
      {
        style: 'boho',
        secondStyle: 'scandinavian',
        palette: null,
        tagMaterials: [],
      },
      {
        style: 'industrial',
        secondStyle: null,
        palette: 'dark',
        tagMaterials: ['brick'],
      },
    ]
    await upsertProducts(
      db,
      tags.map((_, index) => product(`t${index}`)),
      T0,
    )
    for (const [index, tags_] of tags.entries()) await tag(`t${index}`, tags_)
    for (const someone of [profile, { ...profile, materials: {} }]) {
      const { results } = await searchProducts(
        db,
        query({ sort: 'taste' }),
        someone,
      )
      expect(results).toHaveLength(4)
      for (const result of results) {
        expect(result.score).toBeCloseTo(tasteMatch(someone, result.tags), 6)
        // The card carries the palette and materials, for the plan's 3D view.
        expect(result.palette).toBe(result.tags.palette)
        expect(result.materials).toEqual(result.tags.materials)
      }
    }
  })

  it('refuses a query it cannot answer', () => {
    expect(() =>
      searchQuerySchema.parse({ market: 'de', kinds: ['sofa'] }),
    ).toThrow()
    expect(() => searchQuerySchema.parse({ market: 'cz', kinds: [] })).toThrow()
    expect(() =>
      searchQuerySchema.parse({ market: 'cz', kinds: ['sofa'], limit: 49 }),
    ).toThrow()
    expect(() =>
      searchQuerySchema.parse({ kinds: ['sofa'], palettes: ['pink'] }),
    ).toThrow()
    // "Does not fit" needs a place to not fit.
    expect(() =>
      searchQuerySchema.parse({ kinds: ['sofa'], outside: true }),
    ).toThrow()
    expect(searchQuerySchema.parse({ kinds: ['sofa'] })).toMatchObject({
      sort: 'price-asc',
      outside: false,
      inStock: true,
      palettes: [],
      materials: [],
      limit: 24,
    })
  })

  it('refuses a taste sort without a profile, and a cursor of another sort or none at all', async () => {
    await upsertProducts(db, [product('a'), product('b')], T0)
    await expect(
      searchProducts(db, query({ sort: 'taste' }), null),
    ).rejects.toEqual(new SearchRefused('taste-without-profile'))
    const { nextCursor } = await searchProducts(db, query({ limit: 1 }), null)
    expect(nextCursor).not.toBeNull()
    await expect(
      searchProducts(
        db,
        query({ sort: 'fit', cursor: nextCursor ?? undefined }),
        null,
      ),
    ).rejects.toEqual(new SearchRefused('bad-cursor'))
    await expect(
      searchProducts(db, query({ cursor: 'garbage' }), null),
    ).rejects.toEqual(new SearchRefused('bad-cursor'))
  })

  it('price up and down', async () => {
    await upsertProducts(
      db,
      [
        product('mid', { price: 200 }),
        product('low', { price: 100 }),
        product('high', { price: 300 }),
      ],
      T0,
    )
    const up = await searchProducts(db, query({ sort: 'price-asc' }), null)
    expect(ids(up.results)).toEqual(['low', 'mid', 'high'])
    const down = await searchProducts(db, query({ sort: 'price-desc' }), null)
    expect(ids(down.results)).toEqual(['high', 'mid', 'low'])
  })

  it('best fit: least room left first, tier 2 after tier 1', async () => {
    await upsertProducts(
      db,
      [
        product('roomy', { width: 1500, depth: 800, price: 100 }),
        product('snug', { width: 1950, depth: 950, price: 300 }),
        product('mid', { width: 1800, depth: 900, price: 200 }),
        product('nodepth', { width: 1990, depth: null, price: 50 }),
      ],
      T0,
    )
    const { results } = await searchProducts(
      db,
      query({ sort: 'fit', place: { maxWidth: 2000, maxDepth: 1000 } }),
      null,
    )
    expect(ids(results)).toEqual(['snug', 'mid', 'roomy', 'nodepth'])
  })

  it('discounts: the largest share off first, none last; a shop that hides it gives none', async () => {
    await upsertProducts(
      db,
      [
        product('none', { price: 100 }),
        product('half', { price: 500, oldPrice: 1000 }),
        product('tenth', { price: 900, oldPrice: 1000 }),
        product('odd', { price: 900, oldPrice: 800 }),
      ],
      T0,
    )
    const { results } = await searchProducts(
      db,
      query({ sort: 'discount' }),
      null,
    )
    expect(ids(results)).toEqual(['half', 'tenth', 'none', 'odd'])
    expect(results.map((result) => result.oldPrice)).toEqual([
      1000,
      1000,
      null,
      null,
    ])
    const hidden = await searchProducts(db, query({ sort: 'discount' }), null, {
      hideOldPrice: ['bonami-cz'],
    })
    expect(hidden.results.map((result) => result.oldPrice)).toEqual([
      null,
      null,
      null,
      null,
    ])
    expect(ids(hidden.results)).toEqual(['none', 'half', 'odd', 'tenth'])
  })

  it('does not fit: the products with a known side over a limit', async () => {
    await upsertProducts(
      db,
      [
        product('fits', { width: 1800 }),
        product('wide', { width: 2100, price: 200 }),
        product('deep', { width: 1800, depth: 1200, price: 100 }),
        product('unknown', { width: null, depth: null }),
      ],
      T0,
    )
    const place = { maxWidth: 2000, maxDepth: 1000 }
    const inside = await searchProducts(db, query({ place }), null)
    expect(ids(inside.results)).toEqual(['fits'])
    const outside = await searchProducts(
      db,
      query({ place, outside: true }),
      null,
    )
    expect(ids(outside.results)).toEqual(['deep', 'wide'])
    expect(outside.results.map((result) => result.tier)).toEqual([null, null])
  })

  it('colour and material filters; an untagged product does not pass an active one', async () => {
    await upsertProducts(
      db,
      [
        product('light', { price: 1 }),
        product('dark', { price: 2 }),
        product('bare', { price: 3 }),
      ],
      T0,
    )
    await tag('light', {
      style: null,
      palette: 'light',
      tagMaterials: ['light-wood'],
    })
    await tag('dark', {
      style: null,
      palette: 'dark',
      tagMaterials: ['metal', 'fabric'],
    })
    const light = await searchProducts(db, query({ palettes: ['light'] }), null)
    expect(ids(light.results)).toEqual(['light'])
    const either = await searchProducts(
      db,
      query({ materials: ['light-wood', 'metal'] }),
      null,
    )
    expect(ids(either.results)).toEqual(['light', 'dark'])
  })

  it('every sort pages without repeats or gaps, equal keys included', async () => {
    await upsertProducts(
      db,
      ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id, index) =>
        product(id, {
          price: 100 * (index % 3),
          oldPrice: index % 2 === 0 ? 1000 : null,
          width: 1800 + 50 * (index % 2),
          depth: index === 6 ? null : 900,
        }),
      ),
      T0,
    )
    for (const sort of [
      'taste',
      'price-asc',
      'price-desc',
      'fit',
      'discount',
    ]) {
      const base = { sort, place: { maxWidth: 2000, maxDepth: 1000 } }
      const whole = await searchProducts(
        db,
        query({ ...base, limit: 48 }),
        profile,
      )
      const seen: string[] = []
      let cursor: string | undefined
      for (let page = 0; page < 10; page++) {
        const { results, nextCursor } = await searchProducts(
          db,
          query({ ...base, limit: 2, cursor }),
          profile,
        )
        seen.push(...ids(results))
        if (nextCursor === null) break
        cursor = nextCursor
      }
      expect(seen, sort).toEqual(ids(whole.results))
      expect(seen).toHaveLength(7)
    }
  })

  it('a hand-edited cursor is refused, never a database error (final review)', async () => {
    await upsertProducts(db, [product('a'), product('b')], T0)
    const edited = (cursor: unknown[]) => btoa(JSON.stringify(cursor))
    const key = filtersKey(query({}))
    for (const cursor of [
      ['price-asc', key, 3000000000, 1, 0, 0, 'bonami-cz:a'],
      ['price-asc', key, 0, 1, 0, 0, 'bonami-cz:\u0000a'],
    ])
      await expect(
        searchProducts(db, query({ cursor: edited(cursor) }), null),
      ).rejects.toEqual(new SearchRefused('bad-cursor'))
  })

  it('a cursor belongs to its filters: with others it is refused (owner, 2026-11-30)', async () => {
    await upsertProducts(
      db,
      [product('a', { price: 1 }), product('b', { price: 2 })],
      T0,
    )
    await tag('a', { style: null, palette: 'light' })
    await tag('b', { style: null, palette: 'light' })
    const { nextCursor } = await searchProducts(db, query({ limit: 1 }), null)
    const cursor = nextCursor ?? undefined
    // The same filters (and another page size) go on.
    expect(
      ids(
        (await searchProducts(db, query({ limit: 5, cursor }), null)).results,
      ),
    ).toEqual(['b'])
    for (const changed of [
      { palettes: ['light'] },
      { maxPrice: 10 },
      { market: 'sk' },
      { inStock: false },
      { kinds: ['sofa', 'sofa_bed'] },
    ])
      await expect(
        searchProducts(db, query({ ...changed, limit: 1, cursor }), null),
      ).rejects.toEqual(new SearchRefused('bad-cursor'))
  })
})

describe('kind filters', () => {
  const kindQuery = (kind: string, input: Record<string, unknown>) =>
    query({ kinds: [kind], ...input })

  it('minSeats keeps the products seating as many or more, not those without a number', async () => {
    await upsertProducts(
      db,
      [
        product('four', { kind: 'table', seats: 4, seatsSource: 'size' }),
        product('six', { kind: 'table', seats: 6, seatsSource: 'feed' }),
        product('eight', { kind: 'table', seats: 8, seatsSource: 'size' }),
        product('none', { kind: 'table' }),
      ],
      T0,
    )
    const { results } = await searchProducts(
      db,
      kindQuery('table', { minSeats: 6 }),
      null,
    )
    expect(ids(results).sort()).toEqual(['eight', 'six'])
  })

  it('mattressWidth keeps only that width', async () => {
    await upsertProducts(
      db,
      [
        product('a', { kind: 'bed', mattressWidth: 1400 }),
        product('b', { kind: 'bed', mattressWidth: 1600 }),
        product('c', { kind: 'bed' }),
      ],
      T0,
    )
    const { results } = await searchProducts(
      db,
      kindQuery('bed', { mattressWidth: 1600 }),
      null,
    )
    expect(ids(results)).toEqual(['b'])
  })

  it("widthBand: above the band's lower edge, up to its upper one", async () => {
    await upsertProducts(
      db,
      [800, 801, 1200, 1201]
        .map((width) => product(`w${width}`, { kind: 'wardrobe', width }))
        .concat(product('none', { kind: 'wardrobe', width: null })),
      T0,
    )
    const { results } = await searchProducts(
      db,
      kindQuery('wardrobe', { widthBand: '80-120' }),
      null,
    )
    expect(ids(results).sort()).toEqual(['w1200', 'w801'])
    const over = await searchProducts(
      db,
      kindQuery('wardrobe', { widthBand: 'over-160' }),
      null,
    )
    expect(ids(over.results)).toEqual([])
    const narrow = await searchProducts(
      db,
      kindQuery('wardrobe', { widthBand: 'to-80' }),
      null,
    )
    expect(ids(narrow.results)).toEqual(['w800'])
  })

  it('a cursor of a query without minSeats is refused with it', async () => {
    await upsertProducts(
      db,
      [
        product('a', { kind: 'table', seats: 6, price: 1 }),
        product('b', { kind: 'table', seats: 6, price: 2 }),
      ],
      T0,
    )
    const { nextCursor } = await searchProducts(
      db,
      kindQuery('table', { limit: 1 }),
      null,
    )
    const cursor = nextCursor ?? undefined
    expect(cursor).toBeDefined()
    for (const changed of [
      { minSeats: 6 },
      { mattressWidth: 1600 },
      { widthBand: 'to-80' },
    ])
      await expect(
        searchProducts(
          db,
          kindQuery('table', { ...changed, limit: 1, cursor }),
          null,
        ),
      ).rejects.toEqual(new SearchRefused('bad-cursor'))
  })

  it('a card carries its seats and mattress width', async () => {
    await upsertProducts(
      db,
      [
        product('t', { kind: 'table', seats: 6, seatsSource: 'feed' }),
        product('b', { kind: 'bed', mattressWidth: 1800 }),
      ],
      T0,
    )
    const tables = await searchProducts(db, kindQuery('table', {}), null)
    expect(tables.results[0]).toMatchObject({
      seats: 6,
      seatsSource: 'feed',
      mattressWidth: null,
    })
    const beds = await searchProducts(db, kindQuery('bed', {}), null)
    expect(beds.results[0]).toMatchObject({
      seats: null,
      seatsSource: null,
      mattressWidth: 1800,
    })
  })

  it('refuses values outside the options', () => {
    for (const input of [
      { minSeats: 0 },
      { minSeats: 21 },
      { minSeats: 2.5 },
      { mattressWidth: 1500 },
      { widthBand: '60-80' },
    ])
      expect(
        searchQuerySchema.safeParse({ kinds: ['table'], ...input }).success,
      ).toBe(false)
  })
})
