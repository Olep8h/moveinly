import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  catalogueImports,
  cataloguePageSizes,
  catalogueProducts,
} from '#/db/schema'
import {
  finishRun,
  pageSizesOf,
  queuePageSizes,
  recordPage,
  takePending,
  upsertProducts,
  databaseSizeMb,
} from './store'
import type { CatalogueRow, ImportCounts } from './store'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

const DAY = 24 * 60 * 60 * 1000
const T0 = new Date('2026-11-27T02:00:00Z')
const T1 = new Date(T0.getTime() + DAY)

const row = (id: string, extra: Partial<CatalogueRow> = {}): CatalogueRow => ({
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
  shopCategory:
    'Kategorie > Nábytek > Sedací soupravy a pohovky > Pohovky a gauče',
  width: 2000,
  depth: null,
  height: 800,
  sizeSources: { width: 'feed', height: 'feed' },
  colour: null,
  materials: [],
  palette: null,
  tagMaterials: [],
  tagSource: null,
  ...extra,
})
const counts = (seen: number): ImportCounts => ({
  seen,
  created: 0,
  changed: 0,
  unmapped: 0,
  withoutSize: 0,
  unreadable: 0,
})
const run = (startedAt: Date, seen: number, complete = true) =>
  finishRun(db, {
    shop: 'bonami-cz',
    startedAt,
    finishedAt: new Date(startedAt.getTime() + 60_000),
    complete,
    counts: counts(seen),
  })
const active = async () =>
  (await db.select().from(catalogueProducts))
    .filter((product) => product.removedAt === null)
    .map((product) => product.id)
    .sort()

describe('catalogue store', () => {
  it('inserts, then updates and marks seen', async () => {
    expect(await upsertProducts(db, [row('1'), row('2')], T0)).toEqual({
      created: 2,
      changed: 0,
    })
    expect(
      await upsertProducts(db, [row('1', { price: 900000 }), row('2')], T1),
    ).toEqual({ created: 0, changed: 1 })
    const [first] = await db.select().from(catalogueProducts)
    const stored = (await db.select().from(catalogueProducts)).find(
      (product) => product.id === 'bonami-cz:1',
    )
    expect(stored).toMatchObject({
      price: 900000,
      firstSeenAt: T0,
      lastSeenAt: T1,
      updatedAt: T1,
    })
    expect(first.style).toBeNull()
  })

  it("keeps the shop's price before a sale, and its change counts as a change", async () => {
    await upsertProducts(db, [row('1', { oldPrice: 1200000 })], T0)
    expect(
      await upsertProducts(db, [row('1', { oldPrice: null })], T1),
    ).toEqual({ created: 0, changed: 1 })
    const [stored] = await db.select().from(catalogueProducts)
    expect(stored.oldPrice).toBeNull()
  })

  it('the same id twice in a batch', async () => {
    await upsertProducts(db, [row('1'), row('1', { price: 5 })], T0)
    const products = await db.select().from(catalogueProducts)
    expect(products).toHaveLength(1)
    expect(products[0].price).toBe(5)
  })

  it('a full run removes what it did not see', async () => {
    await upsertProducts(db, [row('1'), row('2'), row('3')], T0)
    await run(T0, 3)
    await upsertProducts(db, [row('1'), row('2')], T1)
    expect(await run(T1, 2)).toEqual({ removed: 1, suspicious: false })
    expect(await active()).toEqual(['bonami-cz:1', 'bonami-cz:2'])
    const [log] = (await db.select().from(catalogueImports)).slice(-1)
    expect(log).toMatchObject({ shop: 'bonami-cz', seen: 2, removed: 1 })
  })

  it('a run that saw under half removes nothing and is suspicious', async () => {
    await upsertProducts(db, [row('1'), row('2'), row('3')], T0)
    await run(T0, 3)
    await upsertProducts(db, [row('1')], T1)
    expect(await run(T1, 1)).toEqual({ removed: 0, suspicious: true })
    expect(await active()).toHaveLength(3)
  })

  it('a shrink the owner accepted removes what was not seen and is not suspicious', async () => {
    await upsertProducts(db, [row('1'), row('2'), row('3')], T0)
    await run(T0, 3)
    await upsertProducts(db, [row('1')], T1)
    const accepted = await finishRun(db, {
      shop: 'bonami-cz',
      startedAt: T1,
      finishedAt: new Date(T1.getTime() + 60_000),
      complete: true,
      counts: counts(1),
      acceptShrink: true,
    })
    expect(accepted).toEqual({ removed: 2, suspicious: false })
    expect(await active()).toEqual(['bonami-cz:1'])
    const [log] = (await db.select().from(catalogueImports)).slice(-1)
    expect(log).toMatchObject({ seen: 1, removed: 2, suspicious: false })
  })

  it('an accepted shrink still removes nothing from an incomplete run', async () => {
    await upsertProducts(db, [row('1'), row('2'), row('3')], T0)
    await run(T0, 3)
    await upsertProducts(db, [row('1')], T1)
    const result = await finishRun(db, {
      shop: 'bonami-cz',
      startedAt: T1,
      finishedAt: new Date(T1.getTime() + 60_000),
      complete: false,
      counts: counts(1),
      acceptShrink: true,
    })
    expect(result).toEqual({ removed: 0, suspicious: false })
    expect(await active()).toHaveLength(3)
  })

  it('an incomplete run removes nothing', async () => {
    await upsertProducts(db, [row('1'), row('2')], T0)
    await run(T0, 2)
    await upsertProducts(db, [row('1')], T1)
    expect(await run(T1, 1, false)).toEqual({ removed: 0, suspicious: false })
    expect(await active()).toHaveLength(2)
  })

  it('a product that comes back is no longer removed', async () => {
    await upsertProducts(db, [row('1'), row('2')], T0)
    await upsertProducts(db, [row('1')], T1)
    await run(T1, 1)
    expect(await active()).toEqual(['bonami-cz:1'])
    const T2 = new Date(T1.getTime() + DAY)
    await upsertProducts(db, [row('1'), row('2')], T2)
    expect(await active()).toEqual(['bonami-cz:1', 'bonami-cz:2'])
  })

  it('re-import keeps the page row and queues once', async () => {
    await upsertProducts(db, [row('1')], T0)
    await queuePageSizes(db, ['bonami-cz:1'], T0)
    await recordPage(db, 'bonami-cz:1', {
      status: 'found',
      sizes: { depth: 950 },
      now: T0,
    })
    await upsertProducts(db, [row('1', { kind: 'sofa_bed', width: null })], T1)
    await queuePageSizes(db, ['bonami-cz:1', 'bonami-cz:1'], T0)
    const pages = await db.select().from(cataloguePageSizes)
    expect(pages).toHaveLength(1)
    expect(pages[0]).toMatchObject({ status: 'found', depth: 950 })
    expect(await pageSizesOf(db, ['bonami-cz:1', 'bonami-cz:9'])).toEqual(
      new Map([['bonami-cz:1', { depth: 950 }]]),
    )
  })

  it('takePending orders and honours attempts and the 30 days', async () => {
    await upsertProducts(
      db,
      [
        row('chair', { kind: 'chair' }),
        row('sofa'),
        row('gone', { available: false }),
      ],
      T0,
    )
    const ids = ['bonami-cz:chair', 'bonami-cz:sofa', 'bonami-cz:gone']
    await queuePageSizes(db, ids, T0)
    expect(
      (await takePending(db, 10, T0)).map((page) => page.productId),
    ).toEqual(['bonami-cz:sofa', 'bonami-cz:chair', 'bonami-cz:gone'])
    expect(await takePending(db, 1, T0)).toEqual([
      { productId: 'bonami-cz:sofa', url: 'https://www.bonami.cz/p/sofa' },
    ])
    await recordPage(db, 'bonami-cz:sofa', {
      status: 'found',
      sizes: { depth: 900 },
      now: T0,
    })
    // A first try and three more.
    for (let attempt = 0; attempt < 3; attempt++)
      await recordPage(db, 'bonami-cz:chair', { status: 'failed', now: T0 })
    expect(
      (await takePending(db, 10, new Date(T0.getTime() + 4 * DAY))).map(
        (page) => page.productId,
      ),
    ).toEqual(['bonami-cz:chair', 'bonami-cz:gone'])
    await recordPage(db, 'bonami-cz:chair', { status: 'failed', now: T0 })
    await recordPage(db, 'bonami-cz:gone', { status: 'none', now: T0 })
    const later = new Date(T0.getTime() + 10 * DAY)
    expect(await takePending(db, 10, later)).toEqual([])
    const much = new Date(T0.getTime() + 31 * DAY)
    expect(
      (await takePending(db, 10, much)).map((page) => page.productId),
    ).toEqual(['bonami-cz:sofa', 'bonami-cz:gone'])
  })

  it('a failed or empty recheck keeps the size found before', async () => {
    await upsertProducts(db, [row('1')], T0)
    await queuePageSizes(db, ['bonami-cz:1'], T0)
    await recordPage(db, 'bonami-cz:1', {
      status: 'found',
      sizes: { depth: 870 },
      now: T0,
    })
    const recheck = new Date(T0.getTime() + 31 * DAY)
    await recordPage(db, 'bonami-cz:1', { status: 'failed', now: recheck })
    expect(await pageSizesOf(db, ['bonami-cz:1'])).toEqual(
      new Map([['bonami-cz:1', { depth: 870 }]]),
    )
    await recordPage(db, 'bonami-cz:1', { status: 'none', now: recheck })
    expect(await pageSizesOf(db, ['bonami-cz:1'])).toEqual(
      new Map([['bonami-cz:1', { depth: 870 }]]),
    )
    // Checked again: not due for another 30 days.
    expect(
      await takePending(db, 10, new Date(recheck.getTime() + 2 * DAY)),
    ).toEqual([])
  })

  it('recordPage found, none, failed with backoff', async () => {
    await upsertProducts(db, [row('1')], T0)
    await queuePageSizes(db, ['bonami-cz:1'], T0)
    await recordPage(db, 'bonami-cz:1', { status: 'failed', now: T0 })
    expect(await takePending(db, 10, T0)).toEqual([])
    expect(await takePending(db, 10, T1)).toHaveLength(1)
    await recordPage(db, 'bonami-cz:1', {
      status: 'found',
      sizes: { width: 2000, depth: 950, height: 800 },
      now: T1,
    })
    const [page] = await db.select().from(cataloguePageSizes)
    expect(page).toMatchObject({
      status: 'found',
      width: 2000,
      depth: 950,
      height: 800,
      attempts: 0,
      fetchedAt: T1,
    })
  })
})

describe('databaseSizeMb (owner, 2026-11-30)', () => {
  it("is the whole database's size in MB, one decimal", async () => {
    const size = await databaseSizeMb(db)
    expect(size).toBeGreaterThan(0)
    expect(Number.isInteger(size * 10)).toBe(true)
  })
})

describe('product details', () => {
  it('a change of the description alone marks the product changed; the same details do not', async () => {
    const details = {
      images: ['https://img.example/1.jpg'],
      description: 'Pohovka',
      params: [['Barva', 'šedá']] as Array<[string, string]>,
      seats: 3,
      seatsSource: 'size',
      mattressWidth: null,
    }
    await upsertProducts(db, [row('1', details)], T0)
    expect(await upsertProducts(db, [row('1', details)], T1)).toEqual({
      created: 0,
      changed: 0,
    })
    const T2 = new Date(T1.getTime() + DAY)
    expect(
      await upsertProducts(
        db,
        [row('1', { ...details, description: 'Pohovka do obýváku' })],
        T2,
      ),
    ).toEqual({ created: 0, changed: 1 })
    const [stored] = await db.select().from(catalogueProducts)
    expect(stored).toMatchObject({
      ...details,
      description: 'Pohovka do obýváku',
    })
  })
})
