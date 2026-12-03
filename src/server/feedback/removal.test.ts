import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { feedback } from '#/db/schema'
import { answerFeedbackRemoval } from './removal'
import { saveFeedback } from './store'
import type { FeedbackRemovalContext } from './removal'
import type { NewFeedback } from './store'
import type { ImageStorage } from '#/server/images/storage'
import type { ProjectsDb } from '#/server/projects/store'

const URL = 'https://app.test/api/feedback/mine'
const ORIGIN = 'https://app.test'

let db: ProjectsDb
let files: Set<string>
let failing: Set<string>
let storage: ImageStorage

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  files = new Set()
  failing = new Set()
  storage = {
    put: () => Promise.reject(new Error('not used')),
    get: () => Promise.resolve(null),
    has: (key) => Promise.resolve(files.has(key)),
    list: () => Promise.resolve([]),
    remove: (keys) => {
      if (keys.some((key) => failing.has(key)))
        return Promise.reject(new Error('storage down'))
      for (const key of keys) files.delete(key)
      return Promise.resolve()
    },
    removeAll: () => Promise.resolve(0),
  }
})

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

async function messageWithScreenshot(ownerId: string, key: string) {
  const { id } = await saveFeedback(db, { ...base, ownerId })
  await db
    .update(feedback)
    .set({ screenshotKey: key, screenshotAt: new Date() })
    .where(eq(feedback.id, id))
  files.add(key)
}

const context = (
  overrides: Partial<FeedbackRemovalContext> = {},
): FeedbackRemovalContext => ({ userId: 'ann', db, storage, ...overrides })

const request = (headers: Record<string, string> = {}, method = 'DELETE') =>
  new Request(URL, {
    method,
    headers: { origin: ORIGIN, 'x-owner-id': 'ann', ...headers },
  })

const owners = async () =>
  (await db.select({ ownerId: feedback.ownerId }).from(feedback)).map(
    (row) => row.ownerId,
  )

describe('DELETE /api/feedback/mine', () => {
  it("removes the account's messages and their screenshots, nobody else's", async () => {
    await saveFeedback(db, base)
    await messageWithScreenshot('ann', 'feedback/a')
    await messageWithScreenshot('bob', 'feedback/b')
    await saveFeedback(db, { ...base, ownerId: null })
    const response = await answerFeedbackRemoval(request(), context())
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ status: 'ok', removed: 2 })
    expect([...files]).toEqual(['feedback/b'])
    expect((await owners()).sort()).toEqual(['bob', null].sort())
  })

  it('answers 503 while a screenshot could not be deleted, and keeps its message', async () => {
    await messageWithScreenshot('ann', 'feedback/stuck')
    await saveFeedback(db, base)
    failing.add('feedback/stuck')
    const response = await answerFeedbackRemoval(request(), context())
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ status: 'unavailable' })
    expect(await owners()).toEqual(['ann'])
  })

  it('answers 503 for messages with screenshots when there is no storage', async () => {
    await messageWithScreenshot('ann', 'feedback/a')
    const response = await answerFeedbackRemoval(
      request(),
      context({ storage: null }),
    )
    expect(response.status).toBe(503)
    expect(await owners()).toEqual(['ann'])
  })

  it('answers 409 for another account, and removes nothing', async () => {
    await saveFeedback(db, { ...base, ownerId: 'bob' })
    const response = await answerFeedbackRemoval(
      request({ 'x-owner-id': 'bob' }),
      context(),
    )
    expect(response.status).toBe(409)
    expect(await owners()).toEqual(['bob'])
  })

  it('answers 401 to a guest, 403 to another site, 405 to another method and 503 without a database', async () => {
    await saveFeedback(db, base)
    expect(
      (await answerFeedbackRemoval(request(), context({ userId: null })))
        .status,
    ).toBe(401)
    expect(
      (
        await answerFeedbackRemoval(
          request({ origin: 'https://evil.test' }),
          context(),
        )
      ).status,
    ).toBe(403)
    expect(
      (await answerFeedbackRemoval(request({}, 'POST'), context())).status,
    ).toBe(405)
    expect(
      (await answerFeedbackRemoval(request(), context({ db: null }))).status,
    ).toBe(503)
    expect(await owners()).toEqual(['ann'])
  })
})
