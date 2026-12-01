import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  catalogueImports,
  cataloguePageSizes,
  catalogueProducts,
} from '#/db/schema'
import { importShop } from './importShop'
import { SHOPS } from './shops'
import { queuePageSizes, recordPage } from './store'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

const bonami = SHOPS.find((shop) => shop.id === 'bonami-cz')
if (!bonami) throw new Error('no bonami-cz')
const feed = readFileSync(
  new URL('./fixtures/bonami-cz.xml', import.meta.url),
  'utf8',
)
async function* chunks(cutAt = Infinity): AsyncIterable<string> {
  for (let at = 0; at < feed.length; at += 1000) {
    if (at >= cutAt) throw new Error('connection reset')
    yield feed.slice(at, at + 1000)
  }
}
const DAY = 24 * 60 * 60 * 1000
const T0 = new Date('2026-11-27T02:00:00Z')
const at = (time: Date) => () => time

describe('importShop', () => {
  it('imports a fixture feed: rows, kinds, unmapped count, queued pages', async () => {
    const result = await importShop(db, bonami, chunks(), at(T0))
    expect(result.counts).toEqual({
      seen: 25,
      created: 25,
      changed: 0,
      unmapped: 3,
      withoutSize: 0,
      unreadable: 0,
    })
    const products = await db.select().from(catalogueProducts)
    expect(products).toHaveLength(25)
    expect(
      products.find((product) => product.id === 'bonami-cz:1910276'),
    ).toMatchObject({
      market: 'cz',
      groupId: 'bonami-cz:842858',
      kind: 'sofa',
      price: 2032500,
      available: true,
      width: 1740,
      depth: null,
      height: 750,
      sizeSources: { width: 'feed', height: 'feed' },
      palette: 'light',
      tagMaterials: ['fabric'],
      tagSource: 'rules',
      pictureKey:
        '/images/fit-crop-fill/4e/29/4e29fe1345c26ea6e6ad95d4af0544ff7b03e3b3-1000x1000.jpeg',
    })
    const queued = (await db.select().from(cataloguePageSizes)).map(
      (page) => page.productId,
    )
    expect(queued).toContain('bonami-cz:1910276')
    expect(queued).not.toContain('bonami-cz:1823058')
    const [log] = await db.select().from(catalogueImports)
    expect(log).toMatchObject({ complete: true, seen: 25, unmapped: 3 })
  })

  it('a second run of the same feed changes nothing and removes nothing', async () => {
    await importShop(db, bonami, chunks(), at(T0))
    const second = await importShop(
      db,
      bonami,
      chunks(),
      at(new Date(T0.getTime() + DAY)),
    )
    expect(second).toMatchObject({
      counts: { seen: 25, created: 0, changed: 0 },
      removed: 0,
      suspicious: false,
    })
  })

  it('a product without a picture has no picture key (B6, step 3)', async () => {
    const first = /<entry>[\s\S]*?<\/entry>/.exec(feed)?.[0] ?? ''
    const id = /<g:id>(\d+)</.exec(first)?.[1]
    const bare = feed.replace(
      first,
      first.replace(/<g:image_link>[^<]*<\/g:image_link>/, ''),
    )
    async function* one(): AsyncIterable<string> {
      yield bare
    }
    await importShop(db, bonami, one(), at(T0))
    const [row] = await db
      .select()
      .from(catalogueProducts)
      .where(sql`${catalogueProducts.id} = ${`bonami-cz:${id}`}`)
    expect(row.imageUrl).toBeNull()
    expect(row.pictureKey).toBeNull()
  })

  it('a row written before picture keys gets its key without counting as changed (B6, step 3)', async () => {
    await importShop(db, bonami, chunks(), at(T0))
    await db.update(catalogueProducts).set({ pictureKey: null })
    const second = await importShop(
      db,
      bonami,
      chunks(),
      at(new Date(T0.getTime() + DAY)),
    )
    expect(second.counts).toMatchObject({ created: 0, changed: 0 })
    const products = await db.select().from(catalogueProducts)
    expect(products.every((product) => product.pictureKey !== null)).toBe(true)
  })

  it('passes an accepted shrink on to the end of the run', async () => {
    await importShop(db, bonami, chunks(), at(T0))
    const half = feed.indexOf('</entry>', feed.length / 5) + '</entry>'.length
    const short = feed.slice(0, half) + feed.slice(feed.lastIndexOf('</feed>'))
    async function* shortFeed(): AsyncIterable<string> {
      yield short
    }
    const result = await importShop(
      db,
      bonami,
      shortFeed(),
      at(new Date(T0.getTime() + DAY)),
      { acceptShrink: true },
    )
    expect(result.suspicious).toBe(false)
    expect(result.removed).toBeGreaterThan(12)
  })

  it('a feed cut short removes nothing', async () => {
    await importShop(db, bonami, chunks(), at(T0))
    await expect(
      importShop(
        db,
        bonami,
        chunks(feed.length / 2),
        at(new Date(T0.getTime() + DAY)),
      ),
    ).rejects.toThrow('connection reset')
    const products = await db.select().from(catalogueProducts)
    expect(products.filter((product) => product.removedAt !== null)).toEqual([])
    const logs = await db.select().from(catalogueImports)
    expect(logs.at(-1)).toMatchObject({
      complete: false,
      removed: 0,
      error: 'connection reset',
    })
  })

  it('a first import cut short keeps what it read', async () => {
    await expect(
      importShop(db, bonami, chunks(feed.length / 2), at(T0)),
    ).rejects.toThrow('connection reset')
    const products = await db.select().from(catalogueProducts)
    expect(products.length).toBeGreaterThan(5)
    expect(products.length).toBeLessThan(25)
  })

  it('counts an entry it cannot read, and reads a repeated product once', async () => {
    const first = /<entry>[\s\S]*?<\/entry>/.exec(feed)?.[0] ?? ''
    const broken = first
      .replace(/<g:id>\d+</, '<g:id>999<')
      .replace(/<g:price>[^<]*</, '<g:price>call us<')
      .replace(/<g:sale_price>[^<]*</, '<g:sale_price><')
    const twice = feed.replace('</feed>', `${first}${broken}</feed>`)
    async function* one(): AsyncIterable<string> {
      yield twice
    }
    const result = await importShop(db, bonami, one(), at(T0))
    expect(result.counts).toMatchObject({
      seen: 25,
      created: 25,
      unreadable: 1,
    })
    const [log] = await db.select().from(catalogueImports)
    expect(log).toMatchObject({ seen: 25, created: 25, unreadable: 1 })
  })

  it('a failure to log the run does not hide why the import stopped', async () => {
    await db.execute(sql`drop table catalogue_imports`)
    await expect(
      importShop(db, bonami, chunks(feed.length / 2), at(T0)),
    ).rejects.toThrow(/^connection reset$/)
  })

  it('uses page sizes already found', async () => {
    await importShop(db, bonami, chunks(), at(T0))
    await queuePageSizes(db, ['bonami-cz:1910276'], T0)
    await recordPage(db, 'bonami-cz:1910276', {
      status: 'found',
      sizes: { depth: 870 },
      now: T0,
    })
    await importShop(db, bonami, chunks(), at(new Date(T0.getTime() + DAY)))
    const [sofa] = (await db.select().from(catalogueProducts)).filter(
      (product) => product.id === 'bonami-cz:1910276',
    )
    expect(sofa).toMatchObject({
      depth: 870,
      sizeSources: { width: 'feed', depth: 'page', height: 'feed' },
    })
  })

  it('a bed whose name does not say who it is for is told by its width (review of 2026-11-30, 2.1)', async () => {
    const kondela = SHOPS.find((shop) => shop.id === 'kondela-cz')
    if (!kondela) throw new Error('no kondela-cz')
    // The fixture's OTO bed without "90x200" in its name: its description says 95,2 cm wide.
    const text = readFileSync(
      new URL('./fixtures/kondela-cz.xml', import.meta.url),
      'utf8',
    )
      .replaceAll(
        'Postel s úložným prostorem, buk, 90x200, OTO',
        'Postel s úložným prostorem, buk, OTO',
      )
      // Its sizes as the shop's parameters (the feed's way for Kondela's other products).
      .replace(
        'Dodávána v demontu</DESCRIPTION>',
        'Dodávána v demontu</DESCRIPTION>' +
          '<PARAM><PARAM_NAME>Šířka</PARAM_NAME><VAL>95 cm</VAL></PARAM>' +
          '<PARAM><PARAM_NAME>Hloubka</PARAM_NAME><VAL>205 cm</VAL></PARAM>',
      )
    async function* whole(): AsyncIterable<string> {
      yield text
    }
    await importShop(db, kondela, whole(), at(T0))
    const [bed] = (await db.select().from(catalogueProducts)).filter(
      (product) => product.id === 'kondela-cz:0000030010',
    )
    expect(bed).toMatchObject({ kind: 'bed_single', width: 950 })
  })

  it("a side out of its kind's bounds is not stated, and the run counts such products (owner, 2026-11-30)", async () => {
    const kondela = SHOPS.find((shop) => shop.id === 'kondela-cz')
    if (!kondela) throw new Error('no kondela-cz')
    // The OTO bed written 20 cm wide, as Kondela writes some corner sofas.
    const text = readFileSync(
      new URL('./fixtures/kondela-cz.xml', import.meta.url),
      'utf8',
    ).replace(
      'Dodávána v demontu</DESCRIPTION>',
      'Dodávána v demontu</DESCRIPTION>' +
        '<PARAM><PARAM_NAME>Šířka</PARAM_NAME><VAL>20 cm</VAL></PARAM>' +
        '<PARAM><PARAM_NAME>Hloubka</PARAM_NAME><VAL>205 cm</VAL></PARAM>',
    )
    async function* whole(): AsyncIterable<string> {
      yield text
    }
    const before = await importShop(db, kondela, whole(), at(T0))
    const [bed] = (await db.select().from(catalogueProducts)).filter(
      (product) => product.id === 'kondela-cz:0000030010',
    )
    expect(bed).toMatchObject({ width: null, depth: 2050 })
    expect(bed.sizeSources).toEqual({ depth: 'feed' })
    expect(before.outOfBounds).toBeGreaterThanOrEqual(1)
  })

  it("reads a shop's feed with that shop's ways: Tvojregal's sizes in bare centimetres", async () => {
    const tvojregal = SHOPS.find((shop) => shop.id === 'tvojregal-sk')
    if (!tvojregal) throw new Error('no tvojregal-sk')
    const text = readFileSync(
      new URL('./fixtures/tvojregal-sk.xml', import.meta.url),
      'utf8',
    )
    async function* whole(): AsyncIterable<string> {
      yield text
    }
    await importShop(db, tvojregal, whole(), at(T0))
    const [shelving] = (await db.select().from(catalogueProducts)).filter(
      (product) => product.id === 'tvojregal-sk:52',
    )
    expect(shelving).toMatchObject({
      market: 'sk',
      kind: 'bookshelf',
      price: 8890,
      currency: 'EUR',
      width: 900,
      depth: 450,
      height: 1800,
      sizeSources: { width: 'feed', depth: 'feed', height: 'feed' },
    })
  })

  it('Bonami.sk takes the sizes read from the page of the same product at Bonami.cz and queues no pages of its own', async () => {
    const bonamiSk = SHOPS.find((shop) => shop.id === 'bonami-sk')
    if (!bonamiSk) throw new Error('no bonami-sk')
    const text = readFileSync(
      new URL('./fixtures/bonami-sk.xml', import.meta.url),
      'utf8',
    )
    async function* whole(): AsyncIterable<string> {
      yield text
    }
    await queuePageSizes(db, ['bonami-cz:1910514'], T0)
    await recordPage(db, 'bonami-cz:1910514', {
      status: 'found',
      sizes: { depth: 1820 },
      now: T0,
    })
    await importShop(db, bonamiSk, whole(), at(T0))
    const [sofa] = (await db.select().from(catalogueProducts)).filter(
      (product) => product.id === 'bonami-sk:1910514',
    )
    expect(sofa).toMatchObject({
      kind: 'sofa_corner',
      depth: 1820,
      sizeSources: { depth: 'page' },
    })
    const queued = (await db.select().from(cataloguePageSizes)).map(
      (page) => page.productId,
    )
    expect(queued).toEqual(['bonami-cz:1910514'])
  })

  it('a second run leaves the page queue as it is: a page read or found empty is not queued again', async () => {
    await importShop(db, bonami, chunks(), at(T0))
    await recordPage(db, 'bonami-cz:1910276', { status: 'none', now: T0 })
    const before = await db.select().from(cataloguePageSizes)
    await importShop(db, bonami, chunks(), at(new Date(T0.getTime() + DAY)))
    expect(await db.select().from(cataloguePageSizes)).toEqual(before)
  })
})
