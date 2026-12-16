import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { feedback, productEvents } from '#/db/schema'
import { memoryCounter } from '#/server/events/fixtures/memoryCounter'
import { recordEvent } from '#/server/events/store'
import { saveFeedback } from '#/server/feedback/store'
import {
  FUNNEL_WEEKS,
  answerFeedbackDone,
  answerFeedbackList,
  answerEventsRemoval,
  answerFeedbackScreenshot,
  answerFunnel,
} from './api'
import type { AdminContext, AdminFeedback } from './api'
import type { NewFeedback } from '#/server/feedback/store'
import type { ImageStorage } from '#/server/images/storage'
import type { ProjectsDb } from '#/server/projects/store'

const ORIGIN = 'https://app.test'
const OWNER = 'owner-1'
const OWNER_IDS = 'someone-else, owner-1'
const NOW = new Date('2026-12-02T12:00:00Z')

let db: ProjectsDb
let files: Map<string, { data: Uint8Array; type: string }>
let storage: ImageStorage

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  files = new Map()
  storage = {
    put: () => Promise.reject(new Error('not used')),
    get: (key) => {
      const file = files.get(key)
      if (file === undefined) return Promise.resolve(null)
      return Promise.resolve({
        body: new Response(new Uint8Array(file.data)).body,
        type: file.type,
        name: '',
        size: file.data.byteLength,
      })
    },
    has: (key) => Promise.resolve(files.has(key)),
    list: () => Promise.resolve([]),
    remove: () => Promise.resolve(),
    removeAll: () => Promise.resolve(0),
  }
})

const context = (overrides: Partial<AdminContext> = {}): AdminContext => ({
  userId: OWNER,
  ownerIds: OWNER_IDS,
  db,
  storage,
  now: () => NOW,
  ...overrides,
})

const message: NewFeedback = {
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

const ID = '3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e6f'
const get = (path: string) => new Request(`${ORIGIN}${path}`)
const post = (path: string, origin: string | null = ORIGIN) =>
  new Request(`${ORIGIN}${path}`, {
    method: 'POST',
    headers: origin === null ? {} : { origin },
  })

/** `POST /api/admin/events/remove` with this body. */
const removeEvents = (body: unknown, origin: string | null = ORIGIN) =>
  new Request(`${ORIGIN}/api/admin/events/remove`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(origin === null ? {} : { origin }),
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })

/** Every admin request, as a non-owner might send it. */
const everyRequest = (ctx: AdminContext) => [
  answerFeedbackList(get('/api/admin/feedback'), ctx),
  answerFeedbackList(get('/api/admin/feedback?state=all'), ctx),
  answerFeedbackDone(post(`/api/admin/feedback/${ID}/done`), ID, ctx),
  answerFeedbackScreenshot(ID, ctx),
  answerFunnel(ctx),
  answerEventsRemoval(removeEvents({ ownerId: 'ann' }), ctx),
]

const listed = async (response: Response) => {
  expect(response.status).toBe(200)
  const body = (await response.json()) as { feedback: AdminFeedback[] }
  return body.feedback
}

describe('admin api', () => {
  it('answers 404 to a non-owner, and to nobody, for every request', async () => {
    await saveFeedback(db, {
      ...message,
      id: ID,
      screenshotKey: `feedback/${ID}`,
    })
    files.set(`feedback/${ID}`, {
      data: new Uint8Array([1]),
      type: 'image/png',
    })
    for (const ctx of [
      context({ userId: 'ann' }),
      context({ userId: null }),
      context({ userId: '' }),
      // No secret: nobody is the owner.
      context({ ownerIds: undefined }),
      context({ ownerIds: '' }),
    ]) {
      for (const response of await Promise.all(everyRequest(ctx))) {
        expect(response.status).toBe(404)
        expect(response.headers.get('cache-control')).toBe('no-store')
        expect(await response.text()).toBe('Not Found')
      }
    }
    // Nothing was marked done by those requests.
    const [row] = await db.select().from(feedback)
    expect(row.doneAt).toBeNull()
  })

  it('says not found to a non-owner before anything else, even without a database', async () => {
    const responses = await Promise.all(
      everyRequest(context({ userId: 'ann', db: null, storage: null })),
    )
    expect(responses.map((response) => response.status)).toEqual([
      404, 404, 404, 404, 404, 404,
    ])
  })

  it('gives the owner the list with each filter, newest first', async () => {
    await saveFeedback(db, {
      ...message,
      topic: 'country',
      country: 'PL',
      shops: 'IKEA',
      createdAt: new Date('2026-12-01T10:00:00Z'),
    })
    await saveFeedback(db, {
      ...message,
      topic: 'country',
      country: 'DE',
      createdAt: new Date('2026-12-01T11:00:00Z'),
    })
    const done = await saveFeedback(db, {
      ...message,
      ownerId: null,
      topic: 'how',
      createdAt: new Date('2026-12-01T12:00:00Z'),
      doneAt: new Date('2026-12-02T09:00:00Z'),
    })

    const all = await listed(
      await answerFeedbackList(get('/api/admin/feedback?state=all'), context()),
    )
    expect(all.map((row) => row.topic)).toEqual(['how', 'country', 'country'])
    const whole = (await (
      await answerFeedbackList(get('/api/admin/feedback?state=all'), context())
    ).json()) as { limit: number }
    expect(whole.limit).toBe(200)
    expect(all[0]).toMatchObject({
      id: done.id,
      fromAccount: false,
      hasScreenshot: false,
      doneAt: '2026-12-02T09:00:00.000Z',
      createdAt: '2026-12-01T12:00:00.000Z',
    })
    // The owner's list never carries an account id or a storage key.
    expect(Object.keys(all[0])).not.toContain('ownerId')
    expect(Object.keys(all[0])).not.toContain('screenshotKey')

    // No state is "new".
    const fresh = await listed(
      await answerFeedbackList(get('/api/admin/feedback'), context()),
    )
    expect(fresh.map((row) => row.country)).toEqual(['DE', 'PL'])
    const doneOnly = await listed(
      await answerFeedbackList(
        get('/api/admin/feedback?state=done'),
        context(),
      ),
    )
    expect(doneOnly.map((row) => row.id)).toEqual([done.id])
    const byTopic = await listed(
      await answerFeedbackList(
        get('/api/admin/feedback?topic=how&state=all'),
        context(),
      ),
    )
    expect(byTopic.map((row) => row.id)).toEqual([done.id])
    const byCountry = await listed(
      await answerFeedbackList(
        get('/api/admin/feedback?country=pl&state=all'),
        context(),
      ),
    )
    expect(byCountry.map((row) => row.shops)).toEqual(['IKEA'])
    // Empty values are no filter.
    const blank = await listed(
      await answerFeedbackList(
        get('/api/admin/feedback?topic=&country=&state='),
        context(),
      ),
    )
    expect(blank).toHaveLength(2)
  })

  it('refuses a query it does not know', async () => {
    for (const query of [
      '?topic=nope',
      '?country=POL',
      '?state=old',
      '?limit=5',
    ]) {
      const response = await answerFeedbackList(
        get(`/api/admin/feedback${query}`),
        context(),
      )
      expect(response.status, query).toBe(400)
    }
  })

  it('marks a message done once: a second time keeps the first date', async () => {
    await saveFeedback(db, { ...message, id: ID })
    const first = await answerFeedbackDone(
      post(`/api/admin/feedback/${ID}/done`),
      ID,
      context(),
    )
    expect(first.status).toBe(200)
    const [marked] = await db.select().from(feedback).where(eq(feedback.id, ID))
    expect(marked.doneAt).toBeInstanceOf(Date)

    const second = await answerFeedbackDone(
      post(`/api/admin/feedback/${ID}/done`),
      ID,
      context(),
    )
    expect(second.status).toBe(200)
    const [again] = await db.select().from(feedback).where(eq(feedback.id, ID))
    expect(again.doneAt).toEqual(marked.doneAt)
  })

  it('marks done only from the app itself, and only a message that exists', async () => {
    await saveFeedback(db, { ...message, id: ID })
    const path = `/api/admin/feedback/${ID}/done`
    expect(
      (await answerFeedbackDone(post(path, 'https://evil.test'), ID, context()))
        .status,
    ).toBe(403)
    expect(
      (await answerFeedbackDone(post(path, null), ID, context())).status,
    ).toBe(403)
    expect(
      (await answerFeedbackDone(post(path), 'not-a-uuid', context())).status,
    ).toBe(400)
    const other = '00000000-0000-4000-8000-000000000000'
    expect(
      (await answerFeedbackDone(post(path), other, context())).status,
    ).toBe(404)
    const [row] = await db.select().from(feedback)
    expect(row.doneAt).toBeNull()
  })

  it('streams the screenshot with its type, never cached and never sniffed', async () => {
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])
    await saveFeedback(db, {
      ...message,
      id: ID,
      screenshotKey: `feedback/${ID}`,
      screenshotAt: NOW,
    })
    files.set(`feedback/${ID}`, { data: bytes, type: 'image/png' })
    const response = await answerFeedbackScreenshot(ID, context())
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes)
  })

  it('serves a stored file of another type only as bytes', async () => {
    await saveFeedback(db, {
      ...message,
      id: ID,
      screenshotKey: `feedback/${ID}`,
    })
    files.set(`feedback/${ID}`, {
      data: new Uint8Array([60, 104]),
      type: 'text/html',
    })
    const response = await answerFeedbackScreenshot(ID, context())
    expect(response.headers.get('content-type')).toBe(
      'application/octet-stream',
    )
  })

  it('answers 404 for a message without a screenshot, or a file that is gone', async () => {
    await saveFeedback(db, { ...message, id: ID })
    expect((await answerFeedbackScreenshot(ID, context())).status).toBe(404)
    await db
      .update(feedback)
      .set({ screenshotKey: `feedback/${ID}` })
      .where(eq(feedback.id, ID))
    expect((await answerFeedbackScreenshot(ID, context())).status).toBe(404)
    expect((await answerFeedbackScreenshot('nope', context())).status).toBe(400)
  })

  it('answers 503 without a database or storage, or when they fail', async () => {
    expect((await answerFunnel(context({ db: null }))).status).toBe(503)
    await saveFeedback(db, {
      ...message,
      id: ID,
      screenshotKey: `feedback/${ID}`,
    })
    expect(
      (await answerFeedbackScreenshot(ID, context({ storage: null }))).status,
    ).toBe(503)
    storage.get = () => Promise.reject(new Error('storage down at host x'))
    const failed = await answerFeedbackScreenshot(ID, context())
    expect(failed.status).toBe(503)
    expect(await failed.text()).not.toContain('host')
  })

  it('answers the funnel for 12 weeks, newest first', async () => {
    await recordEvent(db, 'ann', 'signed_up', new Date('2026-12-01T08:00:00Z'))
    await recordEvent(db, 'bob', 'signed_up', new Date('2026-11-24T08:00:00Z'))
    const response = await answerFunnel(context())
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const body = (await response.json()) as {
      weeks: Array<{ week: string; counts: Record<string, number> }>
    }
    expect(body.weeks).toHaveLength(FUNNEL_WEEKS)
    expect(FUNNEL_WEEKS).toBe(12)
    expect(body.weeks[0].week).toBe('2026-W49')
    expect(body.weeks[0].counts.signed_up).toBe(1)
    expect(body.weeks[1].counts.signed_up).toBe(1)
    expect(body.weeks[11].week).toBe('2026-W38')
  })

  it('answers visits without an account beside the accounts', async () => {
    const { counter } = memoryCounter()
    await counter.add({
      day: '2026-12-01',
      steps: ['signup_viewed'],
      locale: 'cs',
      phone: true,
    })
    const response = await answerFunnel(context({ guestCounter: counter }))
    expect(await response.json()).toMatchObject({
      guests: [
        {
          week: '2026-W49',
          step: 'signup_viewed',
          locale: 'cs',
          phone: true,
          visits: 1,
        },
      ],
    })
  })

  it("leaves the owner's own accounts out of the funnel", async () => {
    await recordEvent(db, OWNER, 'returned', new Date('2026-12-01T08:00:00Z'))
    await recordEvent(db, 'ann', 'returned', new Date('2026-12-01T08:00:00Z'))
    const response = await answerFunnel(context())
    const body = (await response.json()) as {
      weeks: Array<{ counts: Record<string, number> }>
    }
    expect(body.weeks[0].counts.returned).toBe(1)
  })

  it("leaves the owner's test accounts out of the funnel", async () => {
    await recordEvent(
      db,
      'tester-1',
      'returned',
      new Date('2026-12-01T08:00:00Z'),
    )
    await recordEvent(db, 'ann', 'returned', new Date('2026-12-01T08:00:00Z'))
    const response = await answerFunnel(
      context({ funnelExcludedIds: 'tester-1' }),
    )
    const body = (await response.json()) as {
      weeks: Array<{ counts: Record<string, number> }>
    }
    expect(body.weeks[0].counts.returned).toBe(1)
  })

  it("opens nothing of the owner's to a test account left out of the funnel", async () => {
    const tester = context({
      userId: 'tester-1',
      funnelExcludedIds: 'tester-1',
    })
    expect((await answerFunnel(tester)).status).toBe(404)
    expect(
      (await answerFeedbackList(get('/api/admin/feedback'), tester)).status,
    ).toBe(404)
  })

  it("removes one account's events on the owner's word, and only from the app itself", async () => {
    await recordEvent(db, 'ann', 'signed_up', NOW)
    await recordEvent(db, 'ann', 'returned', NOW)
    await recordEvent(db, 'bob', 'signed_up', NOW)
    const elsewhere = await answerEventsRemoval(
      removeEvents({ ownerId: 'ann' }, 'https://evil.test'),
      context(),
    )
    expect(elsewhere.status).toBe(403)
    for (const body of [{}, { ownerId: '' }, { ownerId: 7 }, 'not json']) {
      const refused = await answerEventsRemoval(removeEvents(body), context())
      expect(refused.status).toBe(400)
    }
    expect(await db.select().from(productEvents)).toHaveLength(3)
    const response = await answerEventsRemoval(
      removeEvents({ ownerId: 'ann' }),
      context(),
    )
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ status: 'ok', removed: 2 })
    const left = await db.select().from(productEvents)
    expect(left.map((event) => event.ownerId)).toEqual(['bob'])
  })

  it('leaves the events alone when a non-owner asks', async () => {
    await recordEvent(db, 'ann', 'signed_up', NOW)
    const response = await answerEventsRemoval(
      removeEvents({ ownerId: 'ann' }),
      context({ userId: 'ann' }),
    )
    expect(response.status).toBe(404)
    expect(await db.select().from(productEvents)).toHaveLength(1)
  })
})
