// A deploy that reaches the database before migration 0006: the search and the product view
// keep working with the neutral style part (CLAUDE.md, the rollout order of style scores).
import { PGlite } from '@electric-sql/pglite'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { STYLE_IDS, TASTE_WEIGHTS } from '#/domain'
import { getProductDetail } from './productDetail'
import { searchProducts, searchQuerySchema } from './search'
import { upsertProducts } from './store'
import { readStyleScale } from './tasteSql'
import type { StyleId, TasteProfile } from '#/domain'
import type { CatalogueRow } from './store'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb
const T0 = new Date('2026-12-01T02:00:00Z')

const styles = (leaning: Partial<Record<StyleId, number>>) =>
  Object.fromEntries(
    STYLE_IDS.map((style) => [style, leaning[style] ?? 0]),
  ) as TasteProfile['styles']

const profile: TasteProfile = {
  quizVersion: 1,
  styles: styles({ japandi: 1, minimal: 0.6 }),
  palettes: { light: 0.8, neutral: 0.5, warm: 0.2, dark: 0, colourful: 0 },
  materials: { fabric: 0.6 },
}

const product = (id: string): CatalogueRow => ({
  id: `bonami-cz:${id}`,
  shop: 'bonami-cz',
  market: 'cz',
  groupId: 'g1',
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
})

const neutral =
  TASTE_WEIGHTS.style * 0.5 +
  TASTE_WEIGHTS.palette * 0.8 +
  TASTE_WEIGHTS.materials * 0.6

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  await upsertProducts(db, [product('a'), product('b')], T0)
  // The database as it is before 0006: no style tables, no picture keys.
  await db.execute(sql`drop table catalogue_style_scores`)
  await db.execute(sql`drop table catalogue_style_stats`)
  await db.execute(sql`alter table catalogue_products drop column picture_key`)
})

describe('before migration 0006 (I1)', () => {
  it('readStyleScale gives no statistics instead of failing', async () => {
    expect(await readStyleScale(db)).toBeNull()
  })

  it('the search sorts by taste with the neutral style part', async () => {
    const { results } = await searchProducts(
      db,
      {
        ...searchQuerySchema.parse({ kinds: ['sofa'], sort: 'taste' }),
        market: 'cz',
      },
      profile,
    )
    expect(results).toHaveLength(1)
    expect(results[0].score).toBeCloseTo(neutral, 6)
    expect(results[0].tags.styleVector).toBeNull()
  })

  it('the product view answers with the neutral style part', async () => {
    const found = await getProductDetail(db, 'bonami-cz:a', profile)
    expect(found?.product.score).toBeCloseTo(neutral, 6)
    expect(found?.variants).toHaveLength(2)
  })
})

describe('readStyleScale and other database errors', () => {
  const failing = (error: unknown) =>
    ({ execute: () => Promise.reject(error) }) as unknown as ProjectsDb

  it('passes on any error but a missing table', async () => {
    const timeout = Object.assign(new Error('canceling statement'), {
      code: '57014',
    })
    await expect(readStyleScale(failing(timeout))).rejects.toBe(timeout)
    const plain = new Error('connection reset')
    await expect(readStyleScale(failing(plain))).rejects.toBe(plain)
  })

  it('reads the code through a wrapped error too', async () => {
    const wrapped = new Error('Failed query', {
      cause: Object.assign(new Error('relation does not exist'), {
        code: '42P01',
      }),
    })
    expect(await readStyleScale(failing(wrapped))).toBeNull()
  })
})
