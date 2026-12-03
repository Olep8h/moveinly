import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { catalogueProducts } from '#/db/schema'
import { PICKS_A } from '#/server/taste/answers.fixture'
import { saveTaste } from '#/server/taste/store'
import { answerCatalogueRequest, tasteNumber } from './api'
import { setCatalogueMarket } from './settings'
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
  extra: {
    country?: string | null
    limiter?: { limit: () => Promise<{ success: boolean }> } | null
  } = {},
) {
  const response = await answerCatalogueRequest(req, {
    userId,
    db: database,
    deeplinks: DEEPLINKS,
    country: extra.country ?? null,
    limiter: extra.limiter ?? null,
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
    // The product the profile lifts says so; the untagged one does not (review of 2026-11-30).
    expect(
      (tasted.json.results as Array<{ id: string; matchesStyle: boolean }>).map(
        (result) => [result.id, result.matchesStyle],
      ),
    ).toEqual([
      ['bonami-cz:scandi', true],
      ['bonami-cz:plain', false],
    ])
    // Without a profile nothing is marked.
    expect(
      (plain.json.results as Array<{ matchesStyle: boolean }>).map(
        (result) => result.matchesStyle,
      ),
    ).toEqual([false, false])
    // The taste number goes along, rounded to two places (room budget, O4); null without a profile.
    for (const result of tasted.json.results as Array<{ score: unknown }>) {
      expect(typeof result.score).toBe('number')
      const score = result.score as number
      expect(score).toBeGreaterThanOrEqual(0)
      expect(score).toBeLessThanOrEqual(1)
      expect(Math.round(score * 100) / 100).toBe(score)
    }
    expect(
      (plain.json.results as Array<{ score: unknown }>).map(
        (result) => result.score,
      ),
    ).toEqual([null, null])
  })

  it('rounds the taste number to two places, and gives null without a profile', () => {
    expect(tasteNumber(0.8371, true)).toBe(0.84)
    expect(tasteNumber(0.005, true)).toBe(0.01)
    expect(tasteNumber(1.2, true)).toBe(1)
    expect(tasteNumber(-0.3, true)).toBe(0)
    expect(tasteNumber(0.8371, false)).toBeNull()
    expect(tasteNumber(null, true)).toBeNull()
    expect(tasteNumber(Number.NaN, true)).toBeNull()
  })

  it('builds the affiliate link', async () => {
    const { json } = await send(request())
    const [first] = json.results as Array<{ affiliateUrl: string }>
    expect(first.affiliateUrl).toBe(
      'https://ehub.cz/c?a=1&url=https%3A%2F%2Fwww.bonami.cz%2Fp%2Fplain',
    )
  })

  it('the market: the account’s choice, else the visitor’s country; the answer names it', async () => {
    await upsertProducts(
      db,
      [
        product('sk', {
          id: 'bonami-sk:sk',
          shop: 'bonami-sk',
          market: 'sk',
          currency: 'EUR',
        }),
      ],
      new Date('2026-11-27T02:00:00Z'),
    )
    const body = { body: { kinds: ['sofa'] } }
    const fromCountry = await send(request(body), 'ann', db, { country: 'SK' })
    expect(fromCountry.json.market).toBe('sk')
    expect(
      (fromCountry.json.results as Array<{ id: string }>).map((r) => r.id),
    ).toEqual(['bonami-sk:sk'])
    expect((await send(request(body))).json.market).toBe('cz')
    await setCatalogueMarket(db, 'ann', 'sk', new Date())
    expect(
      (await send(request(body), 'ann', db, { country: 'CZ' })).json.market,
    ).toBe('sk')
    // A market named in the query wins.
    expect(
      (await send(request({ body: { market: 'cz', kinds: ['sofa'] } }))).json
        .market,
    ).toBe('cz')
  })

  it('cards carry what a card shows, and not the taste details', async () => {
    const { json } = await send(request())
    const [first] = json.results as Array<Record<string, unknown>>
    // The palette and materials go along for the plan's 3D view, and the taste number for the
    // room budget (O4); the tags and styles do not.
    expect(first).not.toHaveProperty('tags')
    expect(first.score).toBeNull()
    expect(Object.keys(first).sort()).toEqual(
      [
        'palette',
        'materials',
        'affiliateUrl',
        'available',
        'currency',
        'depth',
        'height',
        'id',
        'imageUrl',
        'kind',
        'matchesStyle',
        'mattressWidth',
        'name',
        'oldPrice',
        'price',
        'score',
        'seats',
        'seatsSource',
        'shop',
        'tier',
        'unknownSides',
        'url',
        'variantCount',
        'width',
      ].sort(),
    )
  })

  it('a taste sort without a profile, or a bad cursor, is a bad request', async () => {
    expect(
      (
        await send(
          request({ body: { market: 'cz', kinds: ['sofa'], sort: 'taste' } }),
        )
      ).json,
    ).toEqual({ status: 'invalid' })
    expect(
      (
        await send(
          request({
            body: { market: 'cz', kinds: ['sofa'], cursor: 'garbage' },
          }),
        )
      ).response.status,
    ).toBe(400)
  })

  it('too many searches a minute', async () => {
    const limiter = { limit: () => Promise.resolve({ success: false }) }
    const { response, json } = await send(request(), 'ann', db, { limiter })
    expect(response.status).toBe(429)
    expect(json).toEqual({ status: 'too-many' })
  })
})
