import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { STYLE_IDS } from '#/domain'
import { catalogueStyleScores, catalogueStyleStats } from '#/db/schema'
import { pictureKey } from './pictureKey'
import { upsertProducts } from './store'
import { STYLE_NAMES } from './style/stylePrompts'
import { STYLE_BUDGET_MS, isStainSwatch, runStyleScores } from './styleScores'
import { takeStylePending } from './styleStore'
import type { StyleId } from '#/domain'
import type { CatalogueRow } from './store'
import type { StyleScoring } from './styleScores'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb
const T0 = new Date('2026-12-01T03:00:00Z')
const MODEL = 'test-model'

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

/** A product whose picture's name says the style the stand-in embedder sees in it. */
const product = (
  id: string,
  picture: string,
  extra: Partial<CatalogueRow> = {},
): CatalogueRow => {
  const imageUrl = `https://shop.test/images/${picture}.jpeg`
  return {
    id: `bonami-cz:${id}`,
    shop: 'bonami-cz',
    market: 'cz',
    groupId: null,
    name: `Sofa ${id}`,
    url: `https://www.bonami.cz/p/${id}`,
    imageUrl,
    pictureKey: pictureKey(imageUrl),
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
  }
}

const SIZE = 20
const oneHot = (index: number) => {
  const vector = new Float32Array(STYLE_IDS.length)
  if (index >= 0) vector[index] = 1
  return vector
}
/** The style a text or a picture's path names. */
const styleIn = (text: string) =>
  STYLE_IDS.findIndex(
    (style) =>
      text.includes(`/${style}-`) || text.includes(` ${STYLE_NAMES[style]} `),
  )

/** A stand-in for CLIP: one axis per style; the time moves by `msPerBatch` with each picture batch. */
function standIn(
  options: { msPerBatch?: number; budgetMs?: number } = {},
): StyleScoring & { texts: string[]; discarded: string[] } {
  let clock = T0.getTime()
  const texts: string[] = []
  const discarded: string[] = []
  return {
    texts,
    discarded,
    model: MODEL,
    seed: 1,
    budgetMs: options.budgetMs ?? 60 * 60 * 1000,
    now: () => new Date(clock),
    embedTexts: (list) => {
      texts.push(...list)
      return Promise.resolve(list.map((text) => oneHot(styleIn(` ${text} `))))
    },
    embedImages: (paths) => {
      clock += options.msPerBatch ?? 0
      return Promise.resolve(paths.map((path) => oneHot(styleIn(path))))
    },
    fetchPicture: (url) =>
      Promise.resolve(
        url.includes('broken')
          ? null
          : `/pictures/${new URL(url).pathname.split('/').at(-1)}`,
      ),
    decode: (path) => {
      // A swatch is wood texture to its edges; everything else stands on white.
      const pixels = new Uint8Array(SIZE * SIZE * 3).fill(
        path.includes('swatch') ? 120 : 255,
      )
      return Promise.resolve({ pixels, width: SIZE, height: SIZE, channels: 3 })
    },
    discard: (path) => {
      discarded.push(path)
      return Promise.resolve()
    },
  }
}

const rows = async () =>
  new Map(
    (await db.select().from(catalogueStyleScores)).map((row) => [
      `${row.pictureKey}|${row.kind}`,
      row,
    ]),
  )
const centredOneHot = (style: StyleId) =>
  STYLE_IDS.map((id) => (id === style ? 7 / 8 : -1 / 8))

describe('runStyleScores', () => {
  it("scores a picture with its kind's prompts; the raw row is centred", async () => {
    await upsertProducts(
      db,
      [
        product('a', 'japandi-1'),
        product('b', 'rustic-1', { kind: 'sofa_bed' }),
      ],
      T0,
    )
    const deps = standIn()
    expect(await runStyleScores(db, deps)).toEqual({
      scored: 2,
      skipped: 0,
      failed: 0,
    })
    const stored = await rows()
    const a = stored.get('/images/japandi-1.jpeg|sofa')
    expect(a?.status).toBe('scored')
    a?.raw?.forEach((value, index) =>
      expect(value).toBeCloseTo(centredOneHot('japandi')[index], 6),
    )
    expect(a?.raw?.reduce((sum, value) => sum + value, 0)).toBeCloseTo(0, 6)
    expect(stored.get('/images/rustic-1.jpeg|sofa_bed')?.status).toBe('scored')
    expect(deps.texts).toContain('a Japandi style sofa')
    expect(deps.texts).toContain('a rustic style sofa bed')
    expect(deps.discarded.sort()).toEqual([
      '/pictures/japandi-1.jpeg',
      '/pictures/rustic-1.jpeg',
    ])
  })

  it('a stain swatch is skipped; a room picture without "moření" is scored', async () => {
    await upsertProducts(
      db,
      [
        product('swatch', 'swatch-japandi', {
          name: 'Botník CONCHA, masiv borovice, moření: ořech',
        }),
        product('room', 'swatch-boho', { name: 'Pohovka v pokoji' }),
        product('white', 'boho-2', { name: 'Postel, moření olše' }),
      ],
      T0,
    )
    expect(await runStyleScores(db, standIn())).toEqual({
      scored: 2,
      skipped: 1,
      failed: 0,
    })
    const stored = await rows()
    expect(stored.get('/images/swatch-japandi.jpeg|sofa')).toMatchObject({
      status: 'skipped',
      raw: null,
    })
    expect(stored.get('/images/swatch-boho.jpeg|sofa')?.status).toBe('scored')
    expect(stored.get('/images/boho-2.jpeg|sofa')?.status).toBe('scored')
  })

  it('a picture that cannot be fetched or decoded is recorded failed', async () => {
    await upsertProducts(
      db,
      [product('a', 'broken-1'), product('b', 'japandi-undecodable')],
      T0,
    )
    const deps = standIn()
    const decode = deps.decode
    deps.decode = (path) =>
      path.includes('undecodable') ? Promise.resolve(null) : decode(path)
    expect(await runStyleScores(db, deps)).toEqual({
      scored: 0,
      skipped: 0,
      failed: 2,
    })
    const stored = await rows()
    expect(stored.get('/images/broken-1.jpeg|sofa')).toMatchObject({
      status: 'failed',
      attempts: 1,
    })
    expect(stored.get('/images/japandi-undecodable.jpeg|sofa')?.status).toBe(
      'failed',
    )
  })

  it('a picture the model cannot read fails alone, not its whole batch', async () => {
    await upsertProducts(
      db,
      [product('a', 'japandi-1'), product('b', 'boho-poison')],
      T0,
    )
    const deps = standIn()
    const embed = deps.embedImages
    deps.embedImages = (paths) =>
      paths.some((path) => path.includes('poison'))
        ? Promise.reject(new Error('cannot read'))
        : embed(paths)
    expect(await runStyleScores(db, deps)).toEqual({
      scored: 1,
      skipped: 0,
      failed: 1,
    })
  })

  it('a picture whose numbers come out NaN is counted and recorded failed (I2)', async () => {
    await upsertProducts(
      db,
      [product('a', 'japandi-1'), product('b', 'boho-nan')],
      T0,
    )
    const deps = standIn()
    const embed = deps.embedImages
    deps.embedImages = async (paths) =>
      (await embed(paths)).map((vector, index) =>
        paths[index].includes('nan') ? vector.map(() => NaN) : vector,
      )
    expect(await runStyleScores(db, deps)).toEqual({
      scored: 1,
      skipped: 0,
      failed: 1,
    })
    expect((await rows()).get('/images/boho-nan.jpeg|sofa')).toMatchObject({
      status: 'failed',
      raw: null,
    })
  })

  it('stops when the time budget is spent and leaves the rest pending', async () => {
    await upsertProducts(
      db,
      Array.from({ length: 50 }, (_, index) =>
        product(`p${index}`, `japandi-${index}`),
      ),
      T0,
    )
    // Each batch of 16 takes 10 minutes; 25 minutes allow three batches to start.
    const deps = standIn({
      msPerBatch: 10 * 60 * 1000,
      budgetMs: 25 * 60 * 1000,
    })
    const done = await runStyleScores(db, deps)
    expect(done.scored).toBe(48)
    const left = await takeStylePending(db, MODEL, 100, deps.now(), 1)
    expect(left).toHaveLength(2)
  })

  it('works out the statistics at the end', async () => {
    await upsertProducts(
      db,
      [
        product('a', 'japandi-1'),
        product('b', 'rustic-1'),
        product('c', 'boho-1'),
      ],
      T0,
    )
    await runStyleScores(db, standIn())
    const [stats] = await db.select().from(catalogueStyleStats)
    expect(stats).toMatchObject({ model: MODEL, pictures: 3 })
    expect(stats.mean[STYLE_IDS.indexOf('japandi')]).toBeCloseTo(
      7 / 8 / 3 - 2 / 8 / 3,
      5,
    )
    expect(stats.k).toBeGreaterThan(0)
  })
})

describe('STYLE_BUDGET_MS (M4)', () => {
  it('is 90 minutes, which leaves the job 20 minutes for setup, the model and the statistics', () => {
    expect(STYLE_BUDGET_MS).toBe(90 * 60 * 1000)
    const workflow = readFileSync(
      '.github/workflows/catalogue-style-scores.yml',
      'utf8',
    )
    const timeout = Number(/timeout-minutes:\s*(\d+)/.exec(workflow)?.[1])
    expect(timeout * 60 * 1000 - STYLE_BUDGET_MS).toBeGreaterThanOrEqual(
      20 * 60 * 1000,
    )
  })
})

describe('isStainSwatch', () => {
  const grey = new Uint8Array(SIZE * SIZE * 3).fill(120)
  const white = new Uint8Array(SIZE * SIZE * 3).fill(255)
  const image = (pixels: Uint8Array) => ({
    pixels,
    width: SIZE,
    height: SIZE,
    channels: 3,
  })

  it('needs both: no white border and "moření" or "morenie" in the name', () => {
    expect(isStainSwatch(image(grey), 'Skříň, moření dub')).toBe(true)
    expect(isStainSwatch(image(grey), 'Skriňa, MORENIE orech')).toBe(true)
    expect(isStainSwatch(image(white), 'Skříň, moření dub')).toBe(false)
    expect(isStainSwatch(image(grey), 'Skříň v pokoji')).toBe(false)
  })
})
