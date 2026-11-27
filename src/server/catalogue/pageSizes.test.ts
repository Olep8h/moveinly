import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { cataloguePageSizes } from '#/db/schema'
import { readPageSizes } from './pageSizes'
import { queuePageSizes, upsertProducts } from './store'
import type { CatalogueRow } from './store'
import type { ProjectsDb } from '#/server/projects/store'

const PAGE = readFileSync(
  new URL('./fixtures/bonami-page.html', import.meta.url),
  'utf8',
)
const T0 = new Date('2026-11-27T06:00:00Z')
let db: ProjectsDb

const row = (id: string): CatalogueRow => ({
  id: `bonami-cz:${id}`,
  shop: 'bonami-cz',
  market: 'cz',
  groupId: null,
  name: `Sofa ${id}`,
  url: `https://www.bonami.cz/p/${id}`,
  imageUrl: null,
  price: 100,
  currency: 'CZK',
  available: true,
  deliveryDays: null,
  kind: 'sofa',
  shopCategory: '',
  width: 2000,
  depth: null,
  height: 800,
  sizeSources: {},
  colour: null,
  materials: [],
  palette: null,
  tagMaterials: [],
  tagSource: null,
})

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  await upsertProducts(db, [row('a'), row('b'), row('c')], T0)
  await queuePageSizes(db, ['bonami-cz:a', 'bonami-cz:b', 'bonami-cz:c'], T0)
})

function deps(answers: Record<string, number | Error>, robots = '') {
  const waits: number[] = []
  const fetched: string[] = []
  return {
    waits,
    fetched,
    deps: {
      fetchPage: (url: string) => {
        fetched.push(url)
        const answer = answers[url.split('/').at(-1) ?? ''] ?? 200
        if (answer instanceof Error) return Promise.reject(answer)
        return Promise.resolve({ status: answer, html: PAGE })
      },
      robots: () => Promise.resolve(robots),
      wait: (ms: number) => {
        waits.push(ms)
        return Promise.resolve()
      },
      now: () => T0,
    },
  }
}
const statuses = async () =>
  Object.fromEntries(
    (await db.select().from(cataloguePageSizes)).map((page) => [
      page.productId.split(':')[1],
      page.status,
    ]),
  )

describe('readPageSizes', () => {
  it('reads a portion with waits between pages', async () => {
    const { deps: d, waits } = deps({})
    expect(await readPageSizes(db, d, 10)).toEqual({ read: 3, stopped: 'done' })
    expect(waits).toEqual([3000, 3000])
    expect(await statuses()).toEqual({ a: 'found', b: 'found', c: 'found' })
    const [page] = await db.select().from(cataloguePageSizes)
    expect(page).toMatchObject({ width: 2620, depth: 1490, height: 880 })
  })

  it('stops on 429 and records nothing more', async () => {
    const { deps: d } = deps({ b: 429 })
    expect(await readPageSizes(db, d, 10)).toEqual({
      read: 1,
      stopped: 'refused',
    })
    // The refused page steps aside, so that the next run does not stop on it again.
    expect(await statuses()).toEqual({ a: 'found', b: 'failed', c: 'pending' })
  })

  it('a failed page is retried later', async () => {
    const { deps: d } = deps({ a: new Error('timeout'), b: 500 })
    await readPageSizes(db, d, 10)
    expect(await statuses()).toEqual({ a: 'failed', b: 'failed', c: 'found' })
  })

  it('disallowed by robots is skipped as none', async () => {
    const { deps: d, fetched } = deps({}, 'User-agent: *\nDisallow: /p/')
    await readPageSizes(db, d, 10)
    expect(fetched).toEqual([])
    expect(await statuses()).toEqual({ a: 'none', b: 'none', c: 'none' })
  })

  it('a bot check stops the run', async () => {
    const { deps: d } = deps({})
    d.fetchPage = () =>
      Promise.resolve({
        status: 200,
        html: '<html>Please solve the captcha</html>',
      })
    expect(await readPageSizes(db, d, 10)).toEqual({
      read: 0,
      stopped: 'refused',
    })
  })
})
