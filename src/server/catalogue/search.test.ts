import { PGlite } from '@electric-sql/pglite'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { tasteMatch } from '#/domain'
import { catalogueProducts } from '#/db/schema'
import { searchProducts, searchQuerySchema } from './search'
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
const query = (input: Record<string, unknown>) =>
  searchQuerySchema.parse({ market: 'cz', kinds: ['sofa'], ...input })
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
      query({ maxWidth: 2000, maxDepth: 1000 }),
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
    const { results } = await searchProducts(db, query({}), profile)
    expect(ids(results)).toEqual(['japandi', 'cheap', 'dear', 'industrial'])
    expect(results[1].score).toBeCloseTo(
      0.5 * 0.3 + 0.5 * ((0.9 + 0.6 + 0.1) / 3),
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

  it('one result per group, with its variants', async () => {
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
    expect(
      all.results[0].variants.map((variant) => variant.id.split(':')[1]).sort(),
    ).toEqual(['v1', 'v2'])
    const narrow = await searchProducts(db, query({ maxWidth: 2200 }), null)
    expect(ids(narrow.results)).toEqual(['v1', 'solo'])
    expect(narrow.results[0].variants).toHaveLength(1)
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
        query({ limit: 2, cursor }),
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
      const { results } = await searchProducts(db, query({}), someone)
      expect(results).toHaveLength(4)
      for (const result of results)
        expect(result.score).toBeCloseTo(tasteMatch(someone, result.tags), 6)
    }
  })

  it('refuses a query it cannot answer', () => {
    expect(() =>
      searchQuerySchema.parse({ market: 'de', kinds: ['sofa'] }),
    ).toThrow()
    expect(() => searchQuerySchema.parse({ market: 'cz', kinds: [] })).toThrow()
    expect(() =>
      searchQuerySchema.parse({ market: 'cz', kinds: ['sofa'], limit: 51 }),
    ).toThrow()
  })
})
