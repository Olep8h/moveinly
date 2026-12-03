import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { tasteMatch } from '#/domain'
import { catalogueStyleStats } from '#/db/schema'
import { MAX_VARIANTS, getProductDetail } from './productDetail'
import { searchProducts, searchQuerySchema } from './search'
import { upsertProducts } from './store'
import { STYLE_MODEL } from './styleModel'
import { recordStyle } from './styleStore'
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
  groupId: 'bonami-cz:g',
  name: `Chair ${id}`,
  url: `https://www.bonami.cz/p/${id}`,
  imageUrl: null,
  price: 1000,
  oldPrice: null,
  currency: 'CZK',
  available: true,
  deliveryDays: null,
  kind: 'chair',
  shopCategory: '',
  width: 500,
  depth: 500,
  height: 900,
  sizeSources: {},
  colour: null,
  materials: [],
  palette: null,
  tagMaterials: [],
  tagSource: null,
  ...extra,
})

describe('getProductDetail', () => {
  it(`at most ${MAX_VARIANTS} variants by price, the product always among them`, async () => {
    await upsertProducts(
      db,
      Array.from({ length: 30 }, (_, index) =>
        product(`v${String(index).padStart(2, '0')}`, { price: 100 + index }),
      ),
      T0,
    )
    const found = await getProductDetail(db, 'bonami-cz:v29', null)
    const ids = found?.variants.map((variant) => variant.id) ?? []
    expect(ids).toHaveLength(MAX_VARIANTS)
    expect(ids.at(-1)).toBe('bonami-cz:v29')
    expect(ids[0]).toBe('bonami-cz:v00')
    expect(found?.product.variantCount).toBe(MAX_VARIANTS)
  })

  it('the old price only above the price; the stored details as they are', async () => {
    await upsertProducts(
      db,
      [
        product('a', {
          groupId: null,
          oldPrice: 900,
          images: ['https://img.example/a.jpg'],
          description: 'Židle',
          params: [['Materiál', 'dub']],
          mattressWidth: null,
        }),
      ],
      T0,
    )
    const found = await getProductDetail(db, 'bonami-cz:a', null)
    expect(found?.product).toMatchObject({
      oldPrice: null,
      images: ['https://img.example/a.jpg'],
      description: 'Židle',
      params: [['Materiál', 'dub']],
      score: null,
    })
  })

  it('before the import fills the pictures, the gallery is the main picture when it is https', async () => {
    await upsertProducts(
      db,
      [
        product('a', {
          groupId: null,
          imageUrl: 'https://img.example/a.jpg',
          images: [],
        }),
        product('b', {
          groupId: null,
          imageUrl: 'http://img.example/b.jpg',
          images: [],
        }),
        product('c', { groupId: null, imageUrl: null, images: [] }),
      ],
      T0,
    )
    const images = async (id: string) =>
      (await getProductDetail(db, `bonami-cz:${id}`, null))?.product.images
    expect(await images('a')).toEqual(['https://img.example/a.jpg'])
    expect(await images('b')).toEqual([])
    expect(await images('c')).toEqual([])
  })

  it('the score is tasteMatch of the stored tags; unknown tags are dropped', async () => {
    await upsertProducts(
      db,
      [
        product('a', {
          groupId: null,
          palette: 'light',
          tagMaterials: ['light-wood', 'plastic'],
        }),
      ],
      T0,
    )
    const found = await getProductDetail(db, 'bonami-cz:a', profile)
    const tags = {
      style: null,
      secondStyle: null,
      palette: 'light' as const,
      materials: ['light-wood' as const],
      styleVector: null,
    }
    expect(found?.product.tags).toEqual(tags)
    expect(found?.product.score).toBeCloseTo(tasteMatch(profile, tags))
    expect(found?.variants[0].score).toBeCloseTo(tasteMatch(profile, tags))
    // The card's own palette and materials, for the plan's 3D view.
    expect(found?.variants[0]).toMatchObject({
      palette: 'light',
      materials: ['light-wood'],
    })
  })

  it("the score has the picture's style part, the same number as the search's (B6, step 3)", async () => {
    await upsertProducts(
      db,
      [
        product('a', {
          groupId: null,
          imageUrl: 'https://1.bonami.cz/images/a.jpeg',
          pictureKey: '/images/a.jpeg',
          palette: 'light',
        }),
      ],
      T0,
    )
    await recordStyle(db, {
      pictureKey: '/images/a.jpeg',
      kind: 'chair',
      model: STYLE_MODEL,
      status: 'scored',
      raw: [-0.01, 0.07, 0, -0.01, -0.02, -0.01, -0.01, -0.01],
      now: T0,
    })
    await db.insert(catalogueStyleStats).values({
      model: STYLE_MODEL,
      mean: [0, 0, 0, 0, 0, 0, 0, 0],
      sd: [0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02],
      k: 0.5,
      pictures: 1,
    })
    const found = await getProductDetail(db, 'bonami-cz:a', profile)
    expect(found?.product.tags.styleVector).not.toBeNull()
    const { results } = await searchProducts(
      db,
      {
        ...searchQuerySchema.parse({ kinds: ['chair'], sort: 'taste' }),
        market: 'cz',
      },
      profile,
    )
    expect(results[0].score).not.toBeCloseTo(
      tasteMatch(profile, { ...results[0].tags, styleVector: null }),
    )
    expect(found?.product.score).toBeCloseTo(results[0].score ?? NaN, 6)
    expect(found?.variants[0].score).toBeCloseTo(results[0].score ?? NaN, 6)
  })
})
