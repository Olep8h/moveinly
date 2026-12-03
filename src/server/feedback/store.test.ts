import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { feedback } from '#/db/schema'
import {
  listFeedback,
  markFeedbackDone,
  removeFeedbackOf,
  saveFeedback,
} from './store'
import type { ImageStorage } from '#/server/images/storage'
import type { NewFeedback } from './store'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

const base: NewFeedback = {
  ownerId: 'ann',
  topic: 'bug',
  message: 'The wall does not move.',
  replyEmail: 'ann@example.com',
  page: '/editor',
  locale: 'en',
  viewportW: 1440,
  viewportH: 900,
  dpr: 2,
  build: 'abc1234',
}

const at = (iso: string) => new Date(iso)

describe('feedback store', () => {
  it('saves a message and lists it with everything sent with it', async () => {
    const { id } = await saveFeedback(db, {
      ...base,
      topic: 'country',
      country: 'PL',
      shops: 'IKEA, Agata',
    })
    expect(id).toMatch(/^[0-9a-f-]{36}$/)
    const [row] = await listFeedback(db, { state: 'all' })
    expect(row).toMatchObject({
      ...base,
      id,
      topic: 'country',
      country: 'PL',
      shops: 'IKEA, Agata',
      screenshotKey: null,
      doneAt: null,
    })
    expect(row.createdAt).toBeInstanceOf(Date)
  })

  it('takes a given id, and a guest has no owner', async () => {
    const id = '3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e6f'
    await saveFeedback(db, { ...base, id, ownerId: null })
    const [row] = await listFeedback(db, { state: 'all' })
    expect(row.id).toBe(id)
    expect(row.ownerId).toBeNull()
  })

  it('lists newest first, by topic, by country and by state', async () => {
    const a = await saveFeedback(db, {
      ...base,
      createdAt: at('2026-12-01T10:00:00Z'),
    })
    const b = await saveFeedback(db, {
      ...base,
      topic: 'country',
      country: 'PL',
      createdAt: at('2026-12-02T10:00:00Z'),
    })
    const c = await saveFeedback(db, {
      ...base,
      topic: 'country',
      country: 'DE',
      createdAt: at('2026-12-03T10:00:00Z'),
    })
    await markFeedbackDone(db, a.id)

    const ids = async (filter: Parameters<typeof listFeedback>[1]) =>
      (await listFeedback(db, filter)).map((row) => row.id)
    expect(await ids({ state: 'all' })).toEqual([c.id, b.id, a.id])
    expect(await ids({ state: 'new' })).toEqual([c.id, b.id])
    expect(await ids({ state: 'done' })).toEqual([a.id])
    expect(await ids({ state: 'all', topic: 'country' })).toEqual([c.id, b.id])
    expect(await ids({ state: 'all', country: 'pl' })).toEqual([b.id])
    expect(await ids({ state: 'new', topic: 'bug' })).toEqual([])
  })

  it('lists at most 200', async () => {
    for (let index = 0; index < 205; index++) await saveFeedback(db, base)
    expect(await listFeedback(db, { state: 'all' })).toHaveLength(200)
  })

  it('marks a message done once, and says when there is none', async () => {
    const { id } = await saveFeedback(db, base)
    expect(await markFeedbackDone(db, id)).toBe(true)
    const [first] = await listFeedback(db, { state: 'done' })
    expect(first.doneAt).toBeInstanceOf(Date)
    expect(await markFeedbackDone(db, id)).toBe(true)
    const [again] = await listFeedback(db, { state: 'done' })
    expect(again.doneAt).toEqual(first.doneAt)
    expect(
      await markFeedbackDone(db, '00000000-0000-4000-8000-000000000000'),
    ).toBe(false)
    expect(await markFeedbackDone(db, 'not-an-id')).toBe(false)
  })
})

describe('removeFeedbackOf', () => {
  /** A storage that holds `keys` and records what it was asked to delete; `failing` keys cannot be deleted. */
  function storageWith(keys: string[], failing: string[] = []) {
    const files = new Set(keys)
    const calls: string[] = []
    const storage: ImageStorage = {
      put: () => Promise.reject(new Error('not used')),
      get: () => Promise.resolve(null),
      has: (key) => Promise.resolve(files.has(key)),
      list: () => Promise.resolve([]),
      remove: (removed) => {
        calls.push(...removed)
        if (removed.some((key) => failing.includes(key)))
          return Promise.reject(new Error('storage down'))
        for (const key of removed) files.delete(key)
        return Promise.resolve()
      },
      removeAll: () => Promise.resolve(0),
    }
    return { storage, files, calls }
  }

  const withScreenshot = async (ownerId: string | null, key: string) => {
    const { id } = await saveFeedback(db, { ...base, ownerId })
    await db
      .update(feedback)
      .set({ screenshotKey: key, screenshotAt: new Date() })
      .where(eq(feedback.id, id))
    return id
  }

  it("removes an account's messages and their screenshot files, and nobody else's", async () => {
    await saveFeedback(db, base)
    await withScreenshot('ann', 'feedback/a')
    await withScreenshot('bob', 'feedback/b')
    await saveFeedback(db, { ...base, ownerId: null })
    const { storage, files, calls } = storageWith(['feedback/a', 'feedback/b'])
    expect(await removeFeedbackOf(db, storage, 'ann')).toEqual({
      removed: 2,
      kept: 0,
    })
    expect(calls).toEqual(['feedback/a'])
    expect([...files]).toEqual(['feedback/b'])
    const left = await listFeedback(db, { state: 'all' })
    expect(left.map((row) => row.ownerId).sort()).toEqual(['bob', null].sort())
  })

  it('deletes the file before the row, and keeps a row whose file could not be deleted', async () => {
    const kept = await withScreenshot('ann', 'feedback/stuck')
    await withScreenshot('ann', 'feedback/ok')
    await saveFeedback(db, base)
    const { storage, files } = storageWith(
      ['feedback/stuck', 'feedback/ok'],
      ['feedback/stuck'],
    )
    expect(await removeFeedbackOf(db, storage, 'ann')).toEqual({
      removed: 2,
      kept: 1,
    })
    expect([...files]).toEqual(['feedback/stuck'])
    const left = await listFeedback(db, { state: 'all' })
    expect(left.map((row) => row.id)).toEqual([kept])
  })

  it('keeps the messages with a screenshot when there is no storage', async () => {
    await withScreenshot('ann', 'feedback/a')
    await saveFeedback(db, base)
    expect(await removeFeedbackOf(db, null, 'ann')).toEqual({
      removed: 1,
      kept: 1,
    })
    expect(await listFeedback(db, { state: 'all' })).toHaveLength(1)
  })
})
