import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { catalogueProducts } from '#/db/schema'
import { PICKS_A } from '#/server/taste/answers.fixture'
import { saveTaste } from '#/server/taste/store'
import { answerCatalogueRequest } from './api'
import { upsertProducts } from './store'
import type { CatalogueRow } from './store'
import type { ProjectsDb } from '#/server/projects/store'

const URL = 'https://app.test/api/catalogue'
const DEEPLINKS = JSON.stringify({
  'bonami-cz': 'https://ehub.cz/c?a=1&url={url}',
})
let db: ProjectsDb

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
  price: 1000,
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
  palette: null,
  tagMaterials: [],
  tagSource: null,
  ...extra,
})

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  await upsertProducts(
    db,
    [product('plain', { price: 100 }), product('scandi', { price: 900 })],
    new Date('2026-11-27T02:00:00Z'),
  )
  await db
    .update(catalogueProducts)
    // The palette and wood of the quiz's Scandinavian photos: the profile below leans to them.
    .set({
      style: 'scandinavian',
      palette: 'light',
      tagMaterials: ['light-wood'],
    })
    .where(eq(catalogueProducts.id, 'bonami-cz:scandi'))
})

function request(
  options: {
    body?: unknown
    raw?: string
    owner?: string
    method?: string
  } = {},
): Request {
  const method = options.method ?? 'POST'
  const raw =
    options.raw ??
    JSON.stringify(options.body ?? { market: 'cz', kinds: ['sofa'] })
  return new Request(URL, {
    method,
    headers: {
      'x-owner-id': options.owner ?? 'ann',
      'content-type': 'application/json',
    },
    body: method === 'POST' ? raw : undefined,
  })
}
async function send(
  req: Request,
  userId: string | null = 'ann',
  database: ProjectsDb | null = db,
) {
  const response = await answerCatalogueRequest(req, {
    userId,
    db: database,
    deeplinks: DEEPLINKS,
  })
  return { response, json: (await response.json()) as Record<string, unknown> }
}

describe('answerCatalogueRequest', () => {
  it('refused without sign-in, and for another account', async () => {
    expect((await send(request(), null)).response.status).toBe(401)
    const other = await send(request({ owner: 'bob' }))
    expect(other.response.status).toBe(409)
    expect(other.json).toEqual({ status: 'other-user' })
  })

  it('an invalid body, another method, no database', async () => {
    expect((await send(request({ raw: '{nope' }))).response.status).toBe(400)
    expect(
      (await send(request({ body: { market: 'de', kinds: ['sofa'] } })))
        .response.status,
    ).toBe(400)
    expect((await send(request({ method: 'GET' }))).response.status).toBe(405)
    expect((await send(request(), 'ann', null)).response.status).toBe(503)
  })

  it('too large a body', async () => {
    const { response } = await send(
      request({
        raw: JSON.stringify({
          market: 'cz',
          kinds: ['sofa'],
          text: 'x'.repeat(5000),
        }),
      }),
    )
    expect(response.status).toBe(413)
  })

  it("searches with the person's taste profile", async () => {
    const plain = await send(request())
    expect(
      (plain.json.results as Array<{ id: string }>).map((result) => result.id),
    ).toEqual(['bonami-cz:plain', 'bonami-cz:scandi'])
    // PICKS_A makes Scandinavian the leading style.
    await saveTaste(db, 'ann', PICKS_A)
    const tasted = await send(
      request({ body: { market: 'cz', kinds: ['sofa'], sort: 'taste' } }),
    )
    expect(
      (tasted.json.results as Array<{ id: string }>).map((result) => result.id),
    ).toEqual(['bonami-cz:scandi', 'bonami-cz:plain'])
    expect(tasted.response.headers.get('cache-control')).toBe('no-store')
  })

  it('builds the affiliate link', async () => {
    const { json } = await send(request())
    const [first] = json.results as Array<{ affiliateUrl: string }>
    expect(first.affiliateUrl).toBe(
      'https://ehub.cz/c?a=1&url=https%3A%2F%2Fwww.bonami.cz%2Fp%2Fplain',
    )
  })
})
