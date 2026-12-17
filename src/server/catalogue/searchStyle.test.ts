import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { STYLE_IDS, TASTE_WEIGHTS, tasteMatch } from '#/domain'
import { catalogueStyleScores, catalogueStyleStats } from '#/db/schema'
import { searchProducts, searchQuerySchema } from './search'
import { upsertProducts } from './store'
import { STYLE_MODEL } from './styleModel'
import { recordStyle } from './styleStore'
import type { StyleId, TasteProfile } from '#/domain'
import type { CatalogueRow } from './store'
import type { SearchResult } from './search'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb
const T0 = new Date('2026-12-01T02:00:00Z')

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

const styles = (leaning: Partial<Record<StyleId, number>>) =>
  Object.fromEntries(
    STYLE_IDS.map((style) => [style, leaning[style] ?? 0]),
  ) as TasteProfile['styles']

const profile: TasteProfile = {
  quizVersion: 1,
  styles: styles({ japandi: 1, minimal: 0.6, scandinavian: 0.3, rustic: 0.2 }),
  palettes: { light: 0.8, neutral: 0.5, warm: 0.2, dark: 0, colourful: 0 },
  materials: { 'light-wood': 0.9, fabric: 0.6, metal: 0.1 },
}
/** No leaning: all 8 styles equal (Review Focus 3). */
const flat: TasteProfile = {
  ...profile,
  styles: styles(Object.fromEntries(STYLE_IDS.map((s) => [s, 0.5]))),
}

/** Of the second quiz: `modern` is spread over two styles of the model. */
const modern: TasteProfile = {
  ...profile,
  quizVersion: 2,
  styles: { ...styles({ rustic: 0.5, boho: 0.25 }), modern: 1 },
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
  imageUrl: `https://1.bonami.cz/images/${id}.jpeg`,
  pictureKey: `/images/${id}.jpeg`,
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
  sizeSources: {},
  colour: null,
  materials: [],
  palette: 'light',
  tagMaterials: ['fabric'],
  tagSource: 'rules',
  ...extra,
})
const query = (input: Record<string, unknown> = {}) => ({
  ...searchQuerySchema.parse({ kinds: ['sofa'], sort: 'taste', ...input }),
  market: 'cz' as const,
})

/** Centred raw numbers leaning to one style. */
const leaningTo = (style: StyleId, strength = 0.08) =>
  STYLE_IDS.map((id) => (id === style ? strength * 7 : -strength) / 8)

const score = (id: string, raw: number[], model = STYLE_MODEL) =>
  recordStyle(db, {
    pictureKey: `/images/${id}.jpeg`,
    kind: 'sofa',
    model,
    status: 'scored',
    raw,
    now: T0,
  })

const STATS = {
  mean: [0.01, -0.01, 0.005, 0, 0, -0.005, 0.002, -0.002],
  sd: [0.02, 0.03, 0.025, 0.02, 0.03, 0.02, 0.025, 0.03],
  k: 0.4,
}
const writeStats = () =>
  db
    .insert(catalogueStyleStats)
    .values({ model: STYLE_MODEL, ...STATS, pictures: 3 })

/** Every result's SQL score against `tasteMatch` with the k the search used. */
function expectEqualToTs(
  results: SearchResult[],
  someone: TasteProfile,
  k: number,
) {
  expect(results.length).toBeGreaterThan(0)
  for (const result of results)
    expect(result.score).toBeCloseTo(tasteMatch(someone, result.tags, k), 6)
}

const byId = (results: SearchResult[]) =>
  new Map(results.map((result) => [result.id.split(':')[1], result]))

/** Step 1's score (palette and materials only) under today's weights: the style part 0.5. */
const neutralScore = (palette: number, material: number) =>
  TASTE_WEIGHTS.style * 0.5 +
  TASTE_WEIGHTS.palette * palette +
  TASTE_WEIGHTS.materials * material

describe('the search with style scores (B6, step 3)', () => {
  it('a profile of the second quiz scores the same in SQL and TS, and lifts what is minimal or scandinavian', async () => {
    const ids = ['minimal', 'scandinavian', 'boho'] as const
    await upsertProducts(
      db,
      ids.map((id) => product(id)),
      T0,
    )
    for (const id of ids) await score(id, leaningTo(id))
    await writeStats()
    const { results } = await searchProducts(db, query(), modern)
    expectEqualToTs(results, modern, STATS.k)
    const found = byId(results)
    for (const id of ['minimal', 'scandinavian'])
      expect(found.get(id)?.score).toBeGreaterThan(
        found.get('boho')?.score ?? 1,
      )
  })

  it('before the first run (no statistics): every score is step 1’s with a neutral style part, SQL equals TS (Review Focus 1)', async () => {
    await upsertProducts(
      db,
      [
        product('a'),
        product('b', { palette: 'dark', tagMaterials: ['metal'] }),
        product('c', { pictureKey: null, imageUrl: null }),
      ],
      T0,
    )
    // Scores alone, without a statistics row, change nothing.
    await score('a', leaningTo('japandi'))
    const { results } = await searchProducts(db, query(), profile)
    expect(results).toHaveLength(3)
    for (const result of results) expect(result.tags.styleVector).toBeNull()
    expectEqualToTs(results, profile, 0)
    const found = byId(results)
    expect(found.get('a')?.score).toBeCloseTo(neutralScore(0.8, 0.6), 6)
    expect(found.get('b')?.score).toBeCloseTo(neutralScore(0, 0.1), 6)
  })

  it('with statistics: rows with and without scores, SQL equals TS; another model’s scores are not read', async () => {
    await upsertProducts(
      db,
      ['a', 'b', 'c', 'd', 'e'].map((id, index) =>
        product(id, {
          palette: index % 2 === 0 ? 'light' : 'warm',
          tagMaterials: index % 3 === 0 ? ['light-wood'] : [],
        }),
      ),
      T0,
    )
    await score('a', leaningTo('japandi'))
    await score('b', leaningTo('industrial', 0.2))
    await score('c', [0.03, -0.02, 0.01, 0, -0.01, 0.005, -0.01, -0.005])
    await score('d', leaningTo('japandi'), 'another-model')
    await writeStats()
    for (const someone of [profile, { ...profile, materials: {} }]) {
      const { results } = await searchProducts(db, query(), someone)
      expectEqualToTs(results, someone, STATS.k)
      const found = byId(results)
      expect(found.get('a')?.tags.styleVector).not.toBeNull()
      expect(found.get('d')?.tags.styleVector).toBeNull()
      expect(found.get('e')?.tags.styleVector).toBeNull()
    }
  })

  it('a product whose picture failed or was skipped keeps the neutral style part (Review Focus 2)', async () => {
    await upsertProducts(
      db,
      [product('failed'), product('skipped'), product('none')],
      T0,
    )
    const base = { kind: 'sofa', model: STYLE_MODEL, now: T0 }
    await recordStyle(db, {
      ...base,
      pictureKey: '/images/failed.jpeg',
      status: 'failed',
    })
    await recordStyle(db, {
      ...base,
      pictureKey: '/images/skipped.jpeg',
      status: 'skipped',
    })
    await writeStats()
    const { results } = await searchProducts(db, query(), profile)
    const neutral = neutralScore(0.8, 0.6)
    for (const result of results) {
      expect(result.tags.styleVector).toBeNull()
      expect(result.score).toBeCloseTo(neutral, 6)
    }
    expectEqualToTs(results, profile, STATS.k)
  })

  it('a scored row with a NaN, an infinity or not 8 numbers is neutral, SQL equals TS (I2)', async () => {
    const bad = {
      nan: [NaN, 0.01, 0, 0, 0, 0, 0, 0],
      inf: [Infinity, 0.01, 0, 0, 0, 0, 0, 0],
      minf: [0.01, -Infinity, 0, 0, 0, 0, 0, 0],
      short: [0.3, -0.3, 0, 0, 0, 0, 0],
      long: [0.3, -0.3, 0, 0, 0, 0, 0, 0, 0],
    }
    await upsertProducts(
      db,
      [...Object.keys(bad), 'good'].map((id) => product(id)),
      T0,
    )
    // Written past the store, which refuses them now: rows from before, or by hand.
    await db.insert(catalogueStyleScores).values(
      Object.entries(bad).map(([id, raw]) => ({
        pictureKey: `/images/${id}.jpeg`,
        kind: 'sofa',
        model: STYLE_MODEL,
        status: 'scored',
        raw,
        scoredAt: T0,
      })),
    )
    await score('good', leaningTo('japandi'))
    await writeStats()
    const { results } = await searchProducts(db, query(), profile)
    const found = byId(results)
    for (const id of Object.keys(bad)) {
      expect(found.get(id)?.tags.styleVector).toBeNull()
      expect(found.get(id)?.score).toBeCloseTo(neutralScore(0.8, 0.6), 6)
    }
    expect(found.get('good')?.tags.styleVector).not.toBeNull()
    expectEqualToTs(results, profile, STATS.k)
  })

  it('a profile with no leaning gives the neutral part, not NaN, in SQL and TS (Review Focus 3)', async () => {
    await upsertProducts(db, [product('a'), product('b')], T0)
    await score('a', leaningTo('japandi', 0.3))
    await writeStats()
    const { results } = await searchProducts(db, query(), flat)
    for (const result of results) {
      expect(Number.isNaN(result.score)).toBe(false)
      expect(result.score).toBeCloseTo(neutralScore(0.8, 0.6), 6)
    }
    expectEqualToTs(results, flat, STATS.k)
  })

  it('a product whose style matches the profile ranks above an equal one without scores, and one against it below', async () => {
    await upsertProducts(
      db,
      [
        product('plain', { price: 100 }),
        product('match', { price: 300 }),
        product('against', { price: 200 }),
      ],
      T0,
    )
    await score('match', leaningTo('japandi'))
    await score('against', leaningTo('industrial'))
    await writeStats()
    const { results } = await searchProducts(db, query(), profile)
    expect(results.map((result) => result.id.split(':')[1])).toEqual([
      'match',
      'plain',
      'against',
    ])
    expectEqualToTs(results, profile, STATS.k)
  })
})
