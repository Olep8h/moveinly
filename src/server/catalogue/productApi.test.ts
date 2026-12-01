import { PGlite } from '@electric-sql/pglite'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { catalogueProducts } from '#/db/schema'
import { PICKS_A } from '#/server/taste/answers.fixture'
import { saveTaste } from '#/server/taste/store'
import { answerProductRequest } from './productApi'
import { finishRun, upsertProducts } from './store'
import type { CatalogueRow } from './store'
import type { ProjectsDb } from '#/server/projects/store'

const BASE = 'https://app.test/api/catalogue/product'
const DEEPLINKS = JSON.stringify({
  'bonami-cz': 'https://ehub.cz/c?a=1&url={url}',
})
const T0 = new Date('2026-11-27T02:00:00Z')
let db: ProjectsDb

const product = (
  id: string,
  extra: Partial<CatalogueRow> = {},
): CatalogueRow => ({
  id: `bonami-cz:${id}`,
  shop: 'bonami-cz',
  market: 'cz',
  groupId: 'bonami-cz:g1',
  name: `Sofa ${id}`,
  url: `https://www.bonami.cz/p/${id}`,
  imageUrl: `https://img.bonami.cz/${id}.jpg`,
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
  images: [
    `https://img.bonami.cz/${id}.jpg`,
    `https://img.bonami.cz/${id}-2.jpg`,
  ],
  description: `About ${id}`,
  params: [['Barva', 'šedá']],
  seats: 3,
  seatsSource: 'size',
  mattressWidth: null,
  ...extra,
})

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  await upsertProducts(
    db,
    [
      product('grey', { price: 2000, colour: 'šedá', oldPrice: 2500 }),
      product('blue', { price: 1000, colour: 'modrá' }),
      product('green', { price: 3000, colour: 'zelená', available: false }),
      product('sk', {
        id: 'bonami-sk:sk',
        shop: 'bonami-sk',
        market: 'sk',
        groupId: 'bonami-cz:g1',
        currency: 'EUR',
      }),
      product('alone', { groupId: null }),
      product('gone', { groupId: 'bonami-cz:g1' }),
      product('removed', { groupId: null }),
    ],
    T0,
  )
  // A later run that does not see "gone" and "removed": they are marked removed.
  const T1 = new Date(T0.getTime() + 1000)
  await upsertProducts(
    db,
    ['grey', 'blue', 'green', 'alone'].map((id) =>
      product(id, {
        ...(id === 'grey'
          ? { price: 2000, colour: 'šedá', oldPrice: 2500 }
          : {}),
        ...(id === 'blue' ? { price: 1000, colour: 'modrá' } : {}),
        ...(id === 'green'
          ? { price: 3000, colour: 'zelená', available: false }
          : {}),
        ...(id === 'alone' ? { groupId: null } : {}),
      }),
    ),
    T1,
  )
  await finishRun(db, {
    shop: 'bonami-cz',
    startedAt: T1,
    finishedAt: new Date(T1.getTime() + 1000),
    complete: true,
    counts: {
      seen: 4,
      created: 0,
      changed: 0,
      unmapped: 0,
      withoutSize: 0,
      unreadable: 0,
    },
  })
})

function request(
  id: string | null,
  options: { owner?: string; method?: string } = {},
): Request {
  const url = id === null ? BASE : `${BASE}?id=${encodeURIComponent(id)}`
  return new Request(url, {
    method: options.method ?? 'GET',
    headers: { 'x-owner-id': options.owner ?? 'ann' },
  })
}
async function send(
  req: Request,
  userId: string | null = 'ann',
  database: ProjectsDb | null = db,
  limiter: { limit: () => Promise<{ success: boolean }> } | null = null,
) {
  const response = await answerProductRequest(req, {
    userId,
    db: database,
    deeplinks: DEEPLINKS,
    limiter,
  })
  return { response, json: (await response.json()) as Record<string, unknown> }
}

/** A database that must not be asked anything. */
const untouchable = new Proxy(
  {},
  {
    get() {
      throw new Error('the database was queried')
    },
  },
) as ProjectsDb

interface Variant {
  id: string
  available: boolean
  colour: string | null
  variantCount: number
}

describe('answerProductRequest', () => {
  it('refused without sign-in, for another account, and for another method', async () => {
    expect((await send(request('bonami-cz:grey'), null)).response.status).toBe(
      401,
    )
    const other = await send(request('bonami-cz:grey', { owner: 'bob' }))
    expect(other.response.status).toBe(409)
    expect(other.json).toEqual({ status: 'other-user' })
    expect(
      (await send(request('bonami-cz:grey', { method: 'POST' }))).response
        .status,
    ).toBe(405)
    expect(
      (await send(request('bonami-cz:grey'), 'ann', null)).response.status,
    ).toBe(503)
  })

  it('a bad id is refused before the database is asked', async () => {
    for (const id of [
      'nope',
      '',
      null,
      'bonami-cz:has space',
      `bonami-cz:${'x'.repeat(200)}`,
    ]) {
      const { response, json } = await send(request(id), 'ann', untouchable)
      expect(response.status).toBe(400)
      expect(json).toEqual({ status: 'invalid' })
    }
  })

  it('an unknown or removed product is not found', async () => {
    for (const id of ['bonami-cz:nothing', 'bonami-cz:removed']) {
      const { response, json } = await send(request(id))
      expect(response.status).toBe(404)
      expect(json).toEqual({ status: 'not-found' })
    }
  })

  it('too many requests', async () => {
    const { response } = await send(request('bonami-cz:grey'), 'ann', db, {
      limit: () => Promise.resolve({ success: false }),
    })
    expect(response.status).toBe(429)
  })

  it('the product with its details and the variants of its group in its market', async () => {
    const { response, json } = await send(request('bonami-cz:grey'))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(json.status).toBe('ok')
    expect(json.product).toMatchObject({
      id: 'bonami-cz:grey',
      name: 'Sofa grey',
      colour: 'šedá',
      oldPrice: 2500,
      images: [
        'https://img.bonami.cz/grey.jpg',
        'https://img.bonami.cz/grey-2.jpg',
      ],
      description: 'About grey',
      params: [['Barva', 'šedá']],
      seats: 3,
      seatsSource: 'size',
      tier: null,
      unknownSides: [],
      variantCount: 3,
      matchesStyle: false,
      styleMatch: null,
      affiliateUrl:
        'https://ehub.cz/c?a=1&url=https%3A%2F%2Fwww.bonami.cz%2Fp%2Fgrey',
    })
    expect(json.product).not.toHaveProperty('score')
    // What the server sorts by stays on the server (B6, step 3).
    expect(json.product).toHaveProperty('tags')
    expect((json.product as { tags: object }).tags).not.toHaveProperty(
      'styleVector',
    )
    const variants = json.variants as Variant[]
    // By price, then id; the removed one and the other market's are left out.
    expect(variants.map((variant) => variant.id)).toEqual([
      'bonami-cz:blue',
      'bonami-cz:grey',
      'bonami-cz:green',
    ])
    expect(variants.map((variant) => variant.available)).toEqual([
      true,
      true,
      false,
    ])
    expect(variants.map((variant) => variant.colour)).toEqual([
      'modrá',
      'šedá',
      'zelená',
    ])
    expect(variants[0]).not.toHaveProperty('images')
    expect(variants[0]).not.toHaveProperty('score')
  })

  it('a product without a group is its own only variant', async () => {
    const { json } = await send(request('bonami-cz:alone'))
    expect((json.variants as Variant[]).map((variant) => variant.id)).toEqual([
      'bonami-cz:alone',
    ])
    expect(json.product).toMatchObject({ variantCount: 1 })
  })

  it('styleMatch names the palette and the materials that lifted the score', async () => {
    await db
      .update(catalogueProducts)
      .set({ palette: 'light', tagMaterials: ['light-wood'] })
      .where(eq(catalogueProducts.id, 'bonami-cz:grey'))
    // PICKS_A leans to the light palette and light wood of the quiz's Scandinavian photos.
    await saveTaste(db, 'ann', PICKS_A)
    const { json } = await send(request('bonami-cz:grey'))
    expect(json.product).toMatchObject({
      matchesStyle: true,
      styleMatch: { palette: 'light', materials: ['light-wood'] },
      tags: { palette: 'light', materials: ['light-wood'] },
    })
    // A variant the profile does not lift is not marked.
    const variants = json.variants as Array<Variant & { matchesStyle: boolean }>
    expect(
      variants.find((variant) => variant.id === 'bonami-cz:blue')?.matchesStyle,
    ).toBe(false)
  })

  it('a failing database is "not now"', async () => {
    const broken = new Proxy(
      {},
      {
        get() {
          throw new Error('connection refused')
        },
      },
    ) as ProjectsDb
    const { response, json } = await send(
      request('bonami-cz:grey'),
      'ann',
      broken,
    )
    expect(response.status).toBe(503)
    expect(json).toEqual({ status: 'unavailable' })
  })
})
