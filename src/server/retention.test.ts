import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { feedback, funnelWeeks, guestCounts, productEvents } from '#/db/schema'
import { runRetention, runRetentionJob } from './retention'
import { memoryCounter } from '#/server/events/fixtures/memoryCounter'
import { recordEvent, weeklyFunnel } from '#/server/events/store'
import { accessOf, decideAccess, requestAccess } from '#/server/aiAccess/store'
import { reserveGeneration } from '#/server/planDrafts/generations'
import type { ImageStorage } from '#/server/images/storage'
import type { NewFeedback } from '#/server/feedback/store'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

const NOW = new Date('2026-12-03T02:17:00Z')
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000)

const base: NewFeedback = {
  ownerId: 'ann',
  topic: 'bug',
  message: 'The wall does not move.',
  page: '/editor',
  locale: 'en',
  viewportW: 1440,
  viewportH: 900,
  dpr: 2,
  build: 'abc1234',
}

async function message(row: Partial<NewFeedback>): Promise<string> {
  const [saved] = await db
    .insert(feedback)
    .values({ ...base, ...row })
    .returning({ id: feedback.id })
  return saved.id
}

/** Storage in memory; `failing` makes every delete reject. */
function memoryStorage(keys: string[], failing = false) {
  const files = new Set(keys)
  const remove = vi.fn(async (gone: string[]) => {
    if (failing) throw new Error('storage down')
    for (const key of gone) files.delete(key)
  })
  const storage = { remove } as unknown as ImageStorage
  return { storage, files, remove }
}

const rows = () => db.select().from(feedback)

describe('runRetention', () => {
  it('removes messages done more than 365 days ago and keeps open and recent ones', async () => {
    const old = await message({ doneAt: daysAgo(366), createdAt: daysAgo(400) })
    const recent = await message({ doneAt: daysAgo(364) })
    const open = await message({ createdAt: daysAgo(900) })
    const { storage } = memoryStorage([])
    const result = await runRetention(db, storage, NOW, [])
    expect(result.feedback).toBe(1)
    const left = (await rows()).map((row) => row.id).sort()
    expect(left).toEqual([recent, open].sort())
    expect(left).not.toContain(old)
  })

  it('removes a screenshot older than 90 days, then clears its key; the message stays', async () => {
    const old = await message({
      screenshotKey: 'feedback/old',
      screenshotAt: daysAgo(91),
    })
    await message({ screenshotKey: 'feedback/new', screenshotAt: daysAgo(89) })
    const { storage, files, remove } = memoryStorage([
      'feedback/old',
      'feedback/new',
    ])
    const result = await runRetention(db, storage, NOW, [])
    expect(result.screenshots).toBe(1)
    expect(remove).toHaveBeenCalledWith(['feedback/old'])
    expect([...files]).toEqual(['feedback/new'])
    const byId = new Map((await rows()).map((row) => [row.id, row]))
    expect(byId.get(old)?.screenshotKey).toBeNull()
    expect(byId.get(old)?.screenshotAt).toBeNull()
    expect(byId.size).toBe(2)
  })

  it('keeps the key when the file could not be deleted', async () => {
    const id = await message({
      screenshotKey: 'feedback/old',
      screenshotAt: daysAgo(400),
      doneAt: daysAgo(380),
    })
    const { storage } = memoryStorage(['feedback/old'], true)
    const result = await runRetention(db, storage, NOW, [])
    expect(result).toMatchObject({ screenshots: 0, feedback: 0 })
    // The row and its key stay, so the next night tries the file again before the row goes.
    const [row] = await rows()
    expect(row).toMatchObject({ id, screenshotKey: 'feedback/old' })
  })

  it('leaves screenshots alone without a storage, and their messages too', async () => {
    await message({
      screenshotKey: 'feedback/old',
      screenshotAt: daysAgo(400),
      doneAt: daysAgo(380),
    })
    const result = await runRetention(db, null, NOW, [])
    expect(result).toMatchObject({ screenshots: 0, feedback: 0 })
    expect(await rows()).toHaveLength(1)
  })

  it('removes an old done message together with its old screenshot in one run', async () => {
    await message({
      screenshotKey: 'feedback/old',
      screenshotAt: daysAgo(400),
      doneAt: daysAgo(380),
    })
    const { storage, files } = memoryStorage(['feedback/old'])
    const result = await runRetention(db, storage, NOW, [])
    expect(result).toMatchObject({ screenshots: 1, feedback: 1 })
    expect(files.size).toBe(0)
    expect(await rows()).toHaveLength(0)
  })

  it("keeps the finished weeks' sums first, so removing old sign-ups changes no past number", async () => {
    // Ann signed up 40 days ago and never confirmed; Bob did both.
    await recordEvent(db, 'ann', 'signed_up', daysAgo(40))
    await recordEvent(db, 'bob', 'signed_up', daysAgo(40))
    await recordEvent(db, 'bob', 'email_confirmed', daysAgo(40))
    const before = await weeklyFunnel(db, 8, NOW, [])
    const result = await runRetention(db, null, NOW, [])
    expect(result.unconfirmedSignUps).toBe(1)
    expect(result.frozenWeeks).toBeGreaterThan(0)
    expect(await weeklyFunnel(db, 8, NOW, [])).toEqual(before)
    const left = await db.select().from(productEvents)
    expect(left.map((row) => `${row.ownerId}:${row.name}`).sort()).toEqual([
      'bob:email_confirmed',
      'bob:signed_up',
    ])
  })

  it('removes events older than 13 months and keeps the rest', async () => {
    await db.insert(productEvents).values([
      { ownerId: 'ann', name: 'item_added', day: '2025-11-02' },
      { ownerId: 'ann', name: 'returned', day: '2025-11-03' },
      { ownerId: 'bob', name: 'returned', day: '2026-12-02' },
    ])
    const result = await runRetention(db, null, NOW, [])
    expect(result.events).toBe(1)
    const left = await db.select().from(productEvents)
    expect(left.map((row) => row.day).sort()).toEqual([
      '2025-11-03',
      '2026-12-02',
    ])
  })
})

describe('runRetentionJob', () => {
  it('runs with the database and storage it is given and logs its counts', async () => {
    const log = vi.fn()
    await runRetentionJob({
      db,
      storage: null,
      guestCounter: null,
      now: NOW,
      ownerIds: [],
      log,
    })
    expect(log).toHaveBeenCalledWith('retention', {
      frozenWeeks: 0,
      feedback: 0,
      screenshots: 0,
      events: 0,
      unconfirmedSignUps: 0,
      lostGenerations: 0,
    })
  })

  it('gives back the attempts of plan generations that never finished', async () => {
    await requestAccess(
      db,
      { ownerId: 'ann', email: 'ann@example.com', note: null },
      daysAgo(1),
    )
    await decideAccess(db, 'ann', { kind: 'approve', count: 5 }, daysAgo(1))
    await reserveGeneration(
      db,
      {
        id: '00000000-0000-4000-8000-000000000001',
        ownerId: 'ann',
        model: 'claude-opus-5-5',
      },
      new Date(NOW.getTime() - 11 * 60_000),
    )
    const log = vi.fn()
    await runRetentionJob({
      db,
      storage: null,
      guestCounter: null,
      now: NOW,
      ownerIds: [],
      log,
    })
    expect(log).toHaveBeenCalledWith(
      'retention',
      expect.objectContaining({ lostGenerations: 1 }),
    )
    expect((await accessOf(db, 'ann'))?.used).toBe(0)
  })

  it("keeps the weeks' sums without the owner's accounts", async () => {
    await recordEvent(db, 'owner', 'returned', daysAgo(10))
    await recordEvent(db, 'ann', 'returned', daysAgo(10))
    await runRetentionJob({
      db,
      storage: null,
      guestCounter: null,
      now: NOW,
      ownerIds: ['owner'],
      log: vi.fn(),
    })
    const kept = await db.select().from(funnelWeeks)
    expect(kept.filter((row) => row.name === 'returned')).toEqual([
      expect.objectContaining({ accounts: 1 }),
    ])
  })

  it("copies the visits' finished days, and goes on when the counter fails", async () => {
    const { counter } = memoryCounter()
    const step = { steps: ['home_viewed'], locale: 'cs', phone: false } as const
    await counter.add({ ...step, steps: [...step.steps], day: '2026-12-02' })
    const log = vi.fn()
    const deps = { db, storage: null, now: NOW, ownerIds: [], log }
    await runRetentionJob({ ...deps, guestCounter: counter })
    expect(log).toHaveBeenCalledWith('guest counts', { days: 1 })
    expect(await db.select().from(guestCounts)).toHaveLength(1)
    const down = {
      ...counter,
      counts: () => Promise.reject(new Error('down')),
    }
    log.mockClear()
    await runRetentionJob({ ...deps, guestCounter: down })
    expect(log).toHaveBeenCalledWith('guest counts', { failed: 'Error: down' })
    expect(log).toHaveBeenCalledWith('retention', expect.anything())
  })

  it('logs and does nothing without a database', async () => {
    const log = vi.fn()
    await runRetentionJob({
      db: null,
      storage: null,
      guestCounter: null,
      now: NOW,
      ownerIds: [],
      log,
    })
    expect(log).toHaveBeenCalledWith('retention', { skipped: 'no-database' })
  })
})
