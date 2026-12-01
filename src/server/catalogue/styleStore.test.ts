import { PGlite } from '@electric-sql/pglite'
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { catalogueStyleScores, catalogueStyleStats } from '#/db/schema'
import { pictureKey } from './pictureKey'
import { upsertProducts } from './store'
import {
  recomputeStyleStats,
  recordStyle,
  recordStyles,
  takeStylePending,
} from './styleStore'
import type { CatalogueRow } from './store'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb
const T0 = new Date('2026-12-01T03:00:00Z')
const DAY = 24 * 60 * 60 * 1000
const later = (days: number) => new Date(T0.getTime() + days * DAY)
const MODEL = 'test-model'

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

const product = (
  id: string,
  imageUrl: string | null,
  extra: Partial<CatalogueRow> = {},
): CatalogueRow => ({
  id: `bonami-cz:${id}`,
  shop: 'bonami-cz',
  market: 'cz',
  groupId: null,
  name: `Sofa ${id}`,
  url: `https://www.bonami.cz/p/${id}`,
  imageUrl,
  pictureKey: imageUrl === null ? null : pictureKey(imageUrl),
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
  palette: null,
  tagMaterials: [],
  tagSource: null,
  ...extra,
})
const picture = (name: string) => `https://1.bonami.cz/images/${name}.jpeg`
const pairs = (taken: Array<{ pictureKey: string; kind: string }>) =>
  taken.map((pair) => `${pair.pictureKey}|${pair.kind}`).sort()

describe('takeStylePending', () => {
  it('takes each (picture, kind) of products on offer once', async () => {
    await upsertProducts(
      db,
      [
        product('a', picture('a')),
        // The same picture from Bonami.sk's host: one pair with "a".
        product('a-sk', 'https://1.bonami.sk/images/a.jpeg', {
          id: 'bonami-sk:a',
          shop: 'bonami-sk',
          market: 'sk',
        }),
        // The same picture for another kind: a pair of its own (the prompts name the kind).
        product('a-bed', picture('a'), { kind: 'sofa_bed' }),
        product('none', null),
        product('gone', picture('gone')),
        product('out', picture('out'), { available: false }),
      ],
      T0,
    )
    await upsertProducts(db, [product('b', picture('b'))], later(1))
    // "gone" was not seen in the later run: mark it removed by hand.
    const { catalogueProducts } = await import('#/db/schema')
    await db
      .update(catalogueProducts)
      .set({ removedAt: later(1) })
      .where(eq(catalogueProducts.id, 'bonami-cz:gone'))
    const taken = await takeStylePending(db, MODEL, 100, later(1), 1)
    expect(pairs(taken)).toEqual([
      '/images/a.jpeg|sofa',
      '/images/a.jpeg|sofa_bed',
      '/images/b.jpeg|sofa',
    ])
    const a = taken.find(
      (pair) => pair.pictureKey === '/images/a.jpeg' && pair.kind === 'sofa',
    )
    expect(a?.imageUrl).toMatch(
      /^https:\/\/1\.bonami\.(cz|sk)\/images\/a\.jpeg$/,
    )
    expect(a?.name).toBe('Sofa a')
  })

  it('a scored or skipped pair is not taken again; another model takes it', async () => {
    await upsertProducts(
      db,
      ['a', 'b', 'c'].map((id) => product(id, picture(id))),
      T0,
    )
    await recordStyle(db, {
      pictureKey: '/images/a.jpeg',
      kind: 'sofa',
      model: MODEL,
      status: 'scored',
      raw: [0, 0, 0, 0, 0, 0, 0, 0],
      now: T0,
    })
    await recordStyle(db, {
      pictureKey: '/images/b.jpeg',
      kind: 'sofa',
      model: MODEL,
      status: 'skipped',
      now: T0,
    })
    expect(pairs(await takeStylePending(db, MODEL, 100, later(30), 1))).toEqual(
      ['/images/c.jpeg|sofa'],
    )
    expect(
      await takeStylePending(db, 'another-model', 100, later(30), 1),
    ).toHaveLength(3)
  })

  it('a failed pair comes back after 1, 2 and 4 days, and not after 4 attempts (Review Focus 4)', async () => {
    await upsertProducts(db, [product('a', picture('a'))], T0)
    const fail = (now: Date) =>
      recordStyle(db, {
        pictureKey: '/images/a.jpeg',
        kind: 'sofa',
        model: MODEL,
        status: 'failed',
        now,
      })
    const due = async (now: Date) =>
      (await takeStylePending(db, MODEL, 10, now, 1)).length === 1
    let at = T0
    for (const delay of [1, 2, 4]) {
      await fail(at)
      expect(await due(new Date(at.getTime() + delay * DAY - 1))).toBe(false)
      at = new Date(at.getTime() + delay * DAY)
      expect(await due(at)).toBe(true)
    }
    await fail(at)
    const [row] = await db
      .select()
      .from(catalogueStyleScores)
      .where(
        and(
          eq(catalogueStyleScores.pictureKey, '/images/a.jpeg'),
          eq(catalogueStyleScores.model, MODEL),
        ),
      )
    expect(row).toMatchObject({ status: 'failed', attempts: 4, raw: null })
    expect(await due(new Date(at.getTime() + 365 * DAY))).toBe(false)
  })

  it('a skipped swatch is never taken again, whatever the time (Review Focus 4)', async () => {
    await upsertProducts(db, [product('a', picture('a'))], T0)
    await recordStyle(db, {
      pictureKey: '/images/a.jpeg',
      kind: 'sofa',
      model: MODEL,
      status: 'skipped',
      now: T0,
    })
    expect(await takeStylePending(db, MODEL, 10, later(365), 1)).toHaveLength(0)
  })

  it('a failed pair that is scored later is final', async () => {
    await upsertProducts(db, [product('a', picture('a'))], T0)
    const base = { pictureKey: '/images/a.jpeg', kind: 'sofa', model: MODEL }
    await recordStyle(db, { ...base, status: 'failed', now: T0 })
    await recordStyle(db, {
      ...base,
      status: 'scored',
      raw: [1, -1, 0, 0, 0, 0, 0, 0],
      now: later(1),
    })
    const [row] = await db.select().from(catalogueStyleScores)
    expect(row).toMatchObject({
      status: 'scored',
      raw: [1, -1, 0, 0, 0, 0, 0, 0],
    })
    expect(row.scoredAt).toEqual(later(1))
    expect(await takeStylePending(db, MODEL, 10, later(30), 1)).toHaveLength(0)
  })

  it('the order is random but the same for the same seed; the limit holds', async () => {
    await upsertProducts(
      db,
      Array.from({ length: 20 }, (_, index) =>
        product(`p${index}`, picture(`p${index}`)),
      ),
      T0,
    )
    const first = await takeStylePending(db, MODEL, 20, T0, 7)
    const again = await takeStylePending(db, MODEL, 20, T0, 7)
    const other = await takeStylePending(db, MODEL, 20, T0, 8)
    const keys = (list: Array<{ pictureKey: string }>) =>
      list.map((pair) => pair.pictureKey)
    expect(keys(again)).toEqual(keys(first))
    expect(keys(other)).not.toEqual(keys(first))
    expect(keys(first)).not.toEqual([...keys(first)].sort())
    expect(await takeStylePending(db, MODEL, 5, T0, 7)).toEqual(
      first.slice(0, 5),
    )
  })
})

describe('recordStyles', () => {
  it('records a batch at once: final and failed pairs side by side, a failure counted on what was there', async () => {
    const base = { kind: 'sofa', model: MODEL, now: T0 }
    await recordStyle(db, {
      ...base,
      pictureKey: '/images/again.jpeg',
      status: 'failed',
    })
    await recordStyles(db, [
      {
        ...base,
        pictureKey: '/images/a.jpeg',
        status: 'scored',
        raw: [1, -1, 0, 0, 0, 0, 0, 0],
      },
      { ...base, pictureKey: '/images/b.jpeg', status: 'skipped' },
      { ...base, pictureKey: '/images/c.jpeg', status: 'failed' },
      {
        ...base,
        pictureKey: '/images/again.jpeg',
        status: 'failed',
        now: later(1),
      },
    ])
    const rows = new Map(
      (await db.select().from(catalogueStyleScores)).map((row) => [
        row.pictureKey,
        row,
      ]),
    )
    expect(rows.get('/images/a.jpeg')).toMatchObject({ status: 'scored' })
    expect(rows.get('/images/b.jpeg')).toMatchObject({ status: 'skipped' })
    expect(rows.get('/images/c.jpeg')).toMatchObject({
      status: 'failed',
      attempts: 1,
      nextAttemptAt: later(1),
    })
    expect(rows.get('/images/again.jpeg')).toMatchObject({
      status: 'failed',
      attempts: 2,
      nextAttemptAt: later(3),
    })
    await recordStyles(db, [])
  })

  it('a scored result with a NaN, an infinity or not 8 numbers is recorded failed (I2)', async () => {
    const base = {
      kind: 'sofa',
      model: MODEL,
      now: T0,
      status: 'scored' as const,
    }
    await recordStyles(db, [
      {
        ...base,
        pictureKey: '/images/nan.jpeg',
        raw: [NaN, 0, 0, 0, 0, 0, 0, 0],
      },
      {
        ...base,
        pictureKey: '/images/inf.jpeg',
        raw: [Infinity, 0, 0, 0, 0, 0, 0, 0],
      },
      { ...base, pictureKey: '/images/short.jpeg', raw: [0, 0, 0, 0, 0, 0, 0] },
      { ...base, pictureKey: '/images/none.jpeg' },
      {
        ...base,
        pictureKey: '/images/good.jpeg',
        raw: [1, -1, 0, 0, 0, 0, 0, 0],
      },
    ])
    const rows = new Map(
      (await db.select().from(catalogueStyleScores)).map((row) => [
        row.pictureKey,
        row,
      ]),
    )
    for (const name of ['nan', 'inf', 'short', 'none'])
      expect(rows.get(`/images/${name}.jpeg`)).toMatchObject({
        status: 'failed',
        raw: null,
        attempts: 1,
        nextAttemptAt: later(1),
      })
    expect(rows.get('/images/good.jpeg')).toMatchObject({ status: 'scored' })
  })
})

describe('recomputeStyleStats', () => {
  it('is null, and writes nothing, without scored pictures', async () => {
    await recordStyle(db, {
      pictureKey: '/images/a.jpeg',
      kind: 'sofa',
      model: MODEL,
      status: 'skipped',
      now: T0,
    })
    expect(await recomputeStyleStats(db, MODEL)).toBeNull()
    expect(await db.select().from(catalogueStyleStats)).toEqual([])
  })

  it('gives each style mean and spread, and k = 1 / (2σ), from the scored rows of the model', async () => {
    // Worked out by hand. Columns 0 and 1: values 1, -1, 0 → mean 0, sd √(2/3);
    // columns 2 and 3: 0, 0, 2 and 0, 0, -2 → mean ±2/3, sd √(8/9); the rest 0 → sd taken as 1.
    // Every product vector has length² 4, so σ = √4 / √7 and k = √7 / 4.
    const rows = [
      [1, -1, 0, 0, 0, 0, 0, 0],
      [-1, 1, 0, 0, 0, 0, 0, 0],
      [0, 0, 2, -2, 0, 0, 0, 0],
    ]
    for (const [index, raw] of rows.entries())
      await recordStyle(db, {
        pictureKey: `/images/${index}.jpeg`,
        kind: 'sofa',
        model: MODEL,
        status: 'scored',
        raw,
        now: T0,
      })
    // Not counted: another model's row, a failed row.
    await recordStyle(db, {
      pictureKey: '/images/x.jpeg',
      kind: 'sofa',
      model: 'another-model',
      status: 'scored',
      raw: [9, -9, 0, 0, 0, 0, 0, 0],
      now: T0,
    })
    await recordStyle(db, {
      pictureKey: '/images/y.jpeg',
      kind: 'sofa',
      model: MODEL,
      status: 'failed',
      now: T0,
    })
    // Not counted either: scored rows written before the store refused them (I2).
    await db.insert(catalogueStyleScores).values(
      [
        [NaN, 0, 0, 0, 0, 0, 0, 0],
        [Infinity, 0, 0, 0, 0, 0, 0, 0],
        [1, -1, 0, 0, 0, 0, 0],
      ].map((raw, index) => ({
        pictureKey: `/images/bad-${index}.jpeg`,
        kind: 'sofa',
        model: MODEL,
        status: 'scored',
        raw,
        scoredAt: T0,
      })),
    )
    const stats = await recomputeStyleStats(db, MODEL)
    const expected = {
      mean: [0, 0, 2 / 3, -2 / 3, 0, 0, 0, 0],
      sd: [
        Math.sqrt(2 / 3),
        Math.sqrt(2 / 3),
        Math.sqrt(8 / 9),
        Math.sqrt(8 / 9),
        1,
        1,
        1,
        1,
      ],
      k: Math.sqrt(7) / 4,
    }
    expect(stats?.pictures).toBe(3)
    stats?.mean.forEach((value, index) =>
      expect(value).toBeCloseTo(expected.mean[index], 5),
    )
    stats?.sd.forEach((value, index) =>
      expect(value).toBeCloseTo(expected.sd[index], 5),
    )
    expect(stats?.k).toBeCloseTo(expected.k, 5)
    const [stored] = await db.select().from(catalogueStyleStats)
    expect(stored.model).toBe(MODEL)
    expect(stored.k).toBeCloseTo(expected.k, 5)
    // Again: the row is replaced, not added.
    await recomputeStyleStats(db, MODEL)
    expect(await db.select().from(catalogueStyleStats)).toHaveLength(1)
  })
})
