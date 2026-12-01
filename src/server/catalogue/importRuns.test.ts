import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { catalogueImports } from '#/db/schema'
import { importAlerts } from './importHealth'
import { lastRuns } from './importRuns'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

const DAY = 24 * 60 * 60 * 1000
const T0 = new Date('2026-11-28T02:00:00Z')
const at = (days: number) => new Date(T0.getTime() + days * DAY)

const log = (
  startedAt: Date,
  extra: Partial<typeof catalogueImports.$inferInsert> = {},
) =>
  db.insert(catalogueImports).values({
    shop: 'bonami-cz',
    startedAt,
    finishedAt: new Date(startedAt.getTime() + 60_000),
    complete: true,
    seen: 1000,
    created: 2,
    changed: 30,
    removed: 0,
    unmapped: 0,
    withoutSize: 0,
    unreadable: 0,
    suspicious: false,
    error: null,
    ...extra,
  })

describe('lastRuns', () => {
  it("reads this run and the shop's previous complete one", async () => {
    await log(at(0), { seen: 900 })
    await log(at(1), { seen: 1000 })
    await log(at(1.5), { complete: false, error: 'broke off', seen: 10 })
    await log(at(1.2), { shop: 'kondela-cz', seen: 5 })
    await log(at(2), { seen: 600 })
    const runs = await lastRuns(db, 'bonami-cz', at(2))
    expect(runs.run).toMatchObject({
      seen: 600,
      complete: true,
      startedAt: at(2),
    })
    // The incomplete run in between and another shop's run are passed over.
    expect(runs.previous).toMatchObject({
      seen: 1000,
      complete: true,
      startedAt: at(1),
    })
    expect(importAlerts(runs).map((alert) => alert.rule)).toEqual(['drop'])
  })

  it('a run that left no row, and a first run', async () => {
    await log(at(0))
    expect(await lastRuns(db, 'bonami-cz', at(1))).toMatchObject({
      run: null,
      previous: { seen: 1000 },
    })
    expect(await lastRuns(db, 'bonami-cz', at(0))).toMatchObject({
      run: { seen: 1000 },
      previous: null,
    })
  })

  it("tells when the shop's last complete run and its first run started", async () => {
    await log(at(0), { complete: false, error: 'broke off' })
    await log(at(1))
    await log(at(2), { complete: false, error: 'broke off' })
    await log(at(1.5), { shop: 'kondela-cz' })
    expect(await lastRuns(db, 'bonami-cz', at(2))).toMatchObject({
      lastCompleteAt: at(1),
      firstRunAt: at(0),
    })
    expect(await lastRuns(db, 'tvojregal-sk', at(2))).toMatchObject({
      lastCompleteAt: null,
      firstRunAt: null,
    })
  })

  it('carries the error a run logged', async () => {
    await log(at(0), { complete: false, error: 'the feed answered 503' })
    const runs = await lastRuns(db, 'bonami-cz', at(0))
    expect(importAlerts(runs)).toEqual([
      { rule: 'error', message: 'the run logged: the feed answered 503' },
    ])
  })
})
