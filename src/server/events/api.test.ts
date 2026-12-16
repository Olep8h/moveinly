import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { productEvents } from '#/db/schema'
import { MAX_EVENT_BODY_BYTES, answerEventRequest } from './api'
import { EVENT_NAMES } from './names'
import { recordEvent } from './store'
import type { EventsContext } from './api'
import type { RateLimiter } from '#/server/products/guard'
import type { ProjectsDb } from '#/server/projects/store'

const URL = 'https://app.test/api/events'
const ORIGIN = 'https://app.test'
const NOW = new Date('2026-12-02T10:00:00Z')

let db: ProjectsDb
let limiterKeys: string[]
let limiter: RateLimiter

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  limiterKeys = []
  limiter = {
    limit: ({ key }) => {
      limiterKeys.push(key)
      return Promise.resolve({ success: true })
    },
  }
})

const context = (overrides: Partial<EventsContext> = {}): EventsContext => ({
  userId: 'ann',
  db,
  limiter,
  now: () => NOW,
  ...overrides,
})

function post(
  body: unknown,
  headers: Record<string, string> = {},
  method = 'POST',
): Request {
  return new Request(URL, {
    method,
    headers: {
      origin: ORIGIN,
      'x-owner-id': 'ann',
      'content-type': 'application/json',
      ...headers,
    },
    body:
      method === 'DELETE'
        ? undefined
        : typeof body === 'string'
          ? body
          : JSON.stringify(body),
  })
}

const ROOM = { ownerId: 'ann', names: ['room_drawn'] }

const remove = (headers: Record<string, string> = {}) =>
  post(undefined, headers, 'DELETE')

const rows = () => db.select().from(productEvents)

describe('POST /api/events', () => {
  it('records an event of the signed-in account, once', async () => {
    const first = await answerEventRequest(post(ROOM), context())
    expect(first.status).toBe(200)
    expect(first.headers.get('cache-control')).toBe('no-store')
    expect(await first.json()).toEqual({ status: 'ok' })
    await answerEventRequest(post(ROOM), context())
    expect(await rows()).toMatchObject([
      { ownerId: 'ann', name: 'room_drawn', day: '2026-12-02' },
    ])
    expect(limiterKeys).toEqual(['ann', 'ann'])
  })

  it('records the steps of a whole visit from one request', async () => {
    await recordEvent(db, 'ann', 'room_drawn', new Date('2026-11-02T10:00:00Z'))
    const response = await answerEventRequest(
      post({
        ownerId: 'ann',
        names: ['returned', 'room_drawn', 'item_added', 'item_added'],
      }),
      context(),
    )
    expect(response.status).toBe(200)
    const kept = (await rows()).map(({ name, day }) => `${name} ${day}`)
    expect(kept.sort()).toEqual([
      'item_added 2026-12-02',
      'returned 2026-12-02',
      'room_drawn 2026-11-02',
    ])
    expect(limiterKeys).toEqual(['ann'])
  })

  it('has room for every step there is', async () => {
    const response = await answerEventRequest(
      post({ ownerId: 'a'.repeat(100), names: [...EVENT_NAMES] }),
      context({ userId: 'a'.repeat(100) }),
    )
    expect(response.status).toBe(200)
    expect(await rows()).toHaveLength(EVENT_NAMES.length)
  })

  it('refuses a name it does not know, or a body that is not one', async () => {
    for (const body of [
      { ...ROOM, names: ['plan_saved'] },
      { ...ROOM, names: [] },
      { ...ROOM, plan: { rooms: [] } },
      { names: ['room_drawn'] },
      {},
      'not json',
      [],
    ]) {
      const response = await answerEventRequest(post(body), context())
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ status: 'invalid' })
    }
    expect(await rows()).toEqual([])
  })

  it('refuses a body larger than an event', async () => {
    const response = await answerEventRequest(
      post({ name: 'room_drawn', pad: 'x'.repeat(MAX_EVENT_BODY_BYTES) }),
      context(),
    )
    expect(response.status).toBe(413)
    expect(await rows()).toEqual([])
  })

  it('answers 401 to a guest and records nothing', async () => {
    for (const userId of [null, '']) {
      const response = await answerEventRequest(post(ROOM), context({ userId }))
      expect(response.status).toBe(401)
      expect(await response.json()).toEqual({ status: 'signed-out' })
    }
    expect(await rows()).toEqual([])
  })

  it('answers 409 when another account is signed in', async () => {
    const response = await answerEventRequest(
      post({ ...ROOM, ownerId: 'bob' }),
      context(),
    )
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ status: 'other-user' })
    expect(await rows()).toEqual([])
  })

  it('takes events only from the app itself', async () => {
    for (const headers of [{ origin: 'https://evil.test' }, { origin: '' }]) {
      const response = await answerEventRequest(post(ROOM, headers), context())
      expect(response.status).toBe(403)
    }
    expect(await rows()).toEqual([])
  })

  it('answers 429 when the account sends too many, and lets them through when the limiter fails', async () => {
    const refused = await answerEventRequest(
      post(ROOM),
      context({
        limiter: { limit: () => Promise.resolve({ success: false }) },
      }),
    )
    expect(refused.status).toBe(429)
    expect(await refused.json()).toEqual({ status: 'slow-down' })
    expect(await rows()).toEqual([])
    const broken = await answerEventRequest(
      post(ROOM),
      context({ limiter: { limit: () => Promise.reject(new Error('down')) } }),
    )
    expect(broken.status).toBe(200)
  })

  it('answers 503 without a database, or when it fails', async () => {
    const none = await answerEventRequest(post(ROOM), context({ db: null }))
    expect(none.status).toBe(503)
    const failing = {
      execute: () => Promise.reject(new Error('connection to db.host failed')),
    } as unknown as ProjectsDb
    const broken = await answerEventRequest(
      post(ROOM),
      context({ db: failing }),
    )
    expect(broken.status).toBe(503)
    expect(await broken.text()).not.toContain('db.host')
  })

  it('takes no other method', async () => {
    const response = await answerEventRequest(
      new Request(URL, {
        method: 'GET',
        headers: { origin: ORIGIN, 'x-owner-id': 'ann' },
      }),
      context(),
    )
    expect(response.status).toBe(405)
  })
})

describe('DELETE /api/events', () => {
  it("removes the signed-in account's own events, and nobody else's", async () => {
    await recordEvent(db, 'ann', 'signed_up', NOW)
    await recordEvent(db, 'ann', 'returned', NOW)
    await recordEvent(db, 'bob', 'signed_up', NOW)
    const response = await answerEventRequest(remove(), context())
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok', removed: 2 })
    expect((await rows()).map((row) => row.ownerId)).toEqual(['bob'])
  })

  it('answers 409 for another account, and removes nothing', async () => {
    await recordEvent(db, 'bob', 'signed_up', NOW)
    const response = await answerEventRequest(
      remove({ 'x-owner-id': 'bob' }),
      context(),
    )
    expect(response.status).toBe(409)
    expect(await rows()).toHaveLength(1)
  })

  it('answers 401 to a guest, 403 to another site and 503 without a database', async () => {
    expect(
      (await answerEventRequest(remove(), context({ userId: null }))).status,
    ).toBe(401)
    expect(
      (
        await answerEventRequest(
          remove({ origin: 'https://evil.test' }),
          context(),
        )
      ).status,
    ).toBe(403)
    expect(
      (await answerEventRequest(remove(), context({ db: null }))).status,
    ).toBe(503)
  })

  it('is not held back by the limiter: closing an account must not wait', async () => {
    const response = await answerEventRequest(
      remove(),
      context({
        limiter: { limit: () => Promise.resolve({ success: false }) },
      }),
    )
    expect(response.status).toBe(200)
  })
})
