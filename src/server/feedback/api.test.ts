import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { feedback } from '#/db/schema'
import {
  MAX_FEEDBACK_BODY_BYTES,
  answerFeedbackContext,
  answerFeedbackRequest,
} from './api'
import { MAX_SCREENSHOT_BYTES } from './schema'
import { TINY_JPEG_BASE64 } from './stripMetadata.fixture'
import type { FeedbackInput } from './schema'
import type { FeedbackRow } from './store'
import type { ImageStorage } from '#/server/images/storage'
import type { RateLimiter } from '#/server/products/guard'
import type { ProjectsDb } from '#/server/projects/store'

const URL = 'https://app.test/api/feedback'
const ORIGIN = 'https://app.test'

let db: ProjectsDb
let files: Map<string, { data: Uint8Array; type: string }>
let storage: ImageStorage
let limiterKeys: string[]
let limiter: RateLimiter
/** Turnstile's stand-in: the token "good" passes once, like a real one. */
let usedTokens: Set<string>
let notified: FeedbackRow[]
let notify: (row: FeedbackRow) => Promise<void>
let waited: Array<Promise<unknown>>

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  files = new Map()
  storage = {
    put: (key, data, type) => {
      files.set(key, { data: new Uint8Array(data), type })
      return Promise.resolve()
    },
    get: () => Promise.resolve(null),
    has: (key) => Promise.resolve(files.has(key)),
    list: () => Promise.resolve([]),
    remove: (keys) => {
      for (const key of keys) files.delete(key)
      return Promise.resolve()
    },
    removeAll: () => Promise.resolve(0),
  }
  limiterKeys = []
  limiter = {
    limit: ({ key }) => {
      limiterKeys.push(key)
      return Promise.resolve({ success: true })
    },
  }
  usedTokens = new Set()
  notified = []
  notify = (row) => {
    notified.push(row)
    return Promise.resolve()
  }
  waited = []
})

const message: FeedbackInput = {
  topic: 'bug',
  message: 'The wall does not move.',
  page: '/editor',
  locale: 'en',
  width: 1440,
  height: 900,
  dpr: 2,
  build: 'abc1234',
}

function request(
  data: unknown = message,
  options: {
    screenshot?: Blob
    origin?: string | null
    token?: string
    ip?: string
    raw?: BodyInit
  } = {},
): Request {
  const headers: Record<string, string> = {}
  if (options.origin !== null) headers.origin = options.origin ?? ORIGIN
  if (options.token) headers['x-turnstile-token'] = options.token
  if (options.ip) headers['cf-connecting-ip'] = options.ip
  let body = options.raw
  if (body === undefined) {
    const form = new FormData()
    form.set('data', JSON.stringify(data))
    if (options.screenshot) form.set('screenshot', options.screenshot, 'x')
    body = form
  }
  return new Request(URL, { method: 'POST', headers, body })
}

async function send(
  req: Request,
  userId: string | null = 'ann',
  overrides: Partial<Parameters<typeof answerFeedbackRequest>[1]> = {},
) {
  const response = await answerFeedbackRequest(req, {
    userId,
    db,
    storage,
    limiter,
    checkPerson: (r) => {
      const token = r.headers.get('x-turnstile-token') ?? ''
      const good = token === 'good' && !usedTokens.has(token)
      usedTokens.add(token)
      return Promise.resolve(good)
    },
    notify,
    waitUntil: (promise) => waited.push(promise),
    now: () => new Date('2026-12-03T12:00:00Z'),
    ...overrides,
  })
  return {
    response,
    json: (await response.json()) as Record<string, unknown>,
  }
}

const stored = () => db.select().from(feedback)

const jpegWithExif = () => {
  const jpeg = Buffer.from(TINY_JPEG_BASE64, 'base64')
  return new Blob([jpeg], { type: 'image/jpeg' })
}

describe('answerFeedbackRequest', () => {
  it('stores a signed-in message with its account and what was sent with it', async () => {
    const { response, json } = await send(
      request({
        ...message,
        replyEmail: 'ann@example.com',
        country: 'PL',
      }),
    )
    expect(response.status).toBe(201)
    expect(json).toEqual({ status: 'ok' })
    expect(response.headers.get('cache-control')).toBe('no-store')
    const [row] = await stored()
    expect(row).toMatchObject({
      ownerId: 'ann',
      topic: 'bug',
      // Another topic than "country" keeps no country.
      country: null,
      message: 'The wall does not move.',
      replyEmail: 'ann@example.com',
      page: '/editor',
      locale: 'en',
      viewportW: 1440,
      viewportH: 900,
      dpr: 2,
      build: 'abc1234',
      screenshotKey: null,
      doneAt: null,
    })
    expect(row.createdAt.toISOString()).toBe('2026-12-03T12:00:00.000Z')
    expect(limiterKeys).toEqual(['ann'])
  })

  it('stores a country and its shops for the topic country', async () => {
    await send(
      request({ ...message, topic: 'country', country: 'pl', shops: 'IKEA' }),
    )
    const [row] = await stored()
    expect(row).toMatchObject({ country: 'PL', shops: 'IKEA' })
  })

  it('refuses a guest without a valid token', async () => {
    const guest = { ...message, replyEmail: 'guest@example.com' }
    for (const token of [undefined, 'bad']) {
      const { response, json } = await send(
        request(guest, { token, ip: '9.9.9.9' }),
        null,
      )
      expect(response.status).toBe(403)
      expect(json).toEqual({ status: 'not-a-person' })
    }
    expect(await stored()).toEqual([])

    // A good token passes once; sent again, it is refused and nothing more is stored.
    expect(
      (await send(request(guest, { token: 'good' }), null)).response.status,
    ).toBe(201)
    const again = await send(request(guest, { token: 'good' }), null)
    expect(again.response.status).toBe(403)
    expect(again.json).toEqual({ status: 'not-a-person' })
    const rows = await stored()
    expect(rows).toHaveLength(1)
    expect(rows[0].ownerId).toBeNull()
    expect(rows[0].replyEmail).toBe('guest@example.com')
  })

  it('keys the limiter by the visitor for a guest', async () => {
    await send(
      request(
        { ...message, replyEmail: 'g@example.com' },
        { token: 'good', ip: '9.9.9.9' },
      ),
      null,
    )
    expect(limiterKeys).toEqual(['9.9.9.9'])
  })

  it('asks a guest for a reply address, before the token is spent', async () => {
    const { response, json } = await send(
      request(message, { token: 'good' }),
      null,
    )
    expect(response.status).toBe(400)
    expect(json).toEqual({ status: 'invalid' })
    expect(usedTokens.size).toBe(0)
    expect(await stored()).toEqual([])
  })

  it('refuses a message that breaks the rules', async () => {
    const wrong: unknown[] = [
      { ...message, message: 'x'.repeat(4001) },
      { ...message, message: '   ' },
      { ...message, topic: 'country' },
      { ...message, topic: 'country', country: 'Czechia' },
      { ...message, topic: 'praise' },
      { ...message, replyEmail: 'not an address' },
      { ...message, page: 'https://evil.example/' },
      { ...message, extra: 1 },
      'not an object',
    ]
    for (const data of wrong) {
      const { response, json } = await send(request(data))
      expect(response.status, JSON.stringify(data)).toBe(400)
      expect(json).toEqual({ status: 'invalid' })
    }
    expect(
      (await send(request(undefined, { raw: 'data=1' }))).response.status,
    ).toBe(400)
    expect(await stored()).toEqual([])
  })

  it('takes a message of 4000 characters', async () => {
    const { response } = await send(
      request({ ...message, message: 'x'.repeat(4000) }),
    )
    expect(response.status).toBe(201)
  })

  it('refuses a screenshot over 5 MB', async () => {
    const big = new Uint8Array(MAX_SCREENSHOT_BYTES + 1)
    big.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const { response, json } = await send(
      request(message, { screenshot: new Blob([big], { type: 'image/png' }) }),
    )
    expect(response.status).toBe(413)
    expect(json).toEqual({ status: 'too-large' })
    expect(files.size).toBe(0)
    expect(await stored()).toEqual([])
  })

  it('refuses a body larger than a screenshot and its message can be, before reading it all', async () => {
    const { response } = await send(
      request(undefined, {
        raw: new Blob([new Uint8Array(MAX_FEEDBACK_BODY_BYTES + 1)]),
      }),
    )
    expect(response.status).toBe(413)
  })

  it('refuses a screenshot that is not a picture, whatever it is called', async () => {
    const pdf = new Blob(['%PDF-1.7 ...'], { type: 'image/png' })
    const { response, json } = await send(request(message, { screenshot: pdf }))
    expect(response.status).toBe(400)
    expect(json).toEqual({ status: 'invalid' })
    expect(await stored()).toEqual([])
  })

  it('stores a JPEG screenshot without its EXIF, under the message id', async () => {
    const { response } = await send(
      request(message, { screenshot: jpegWithExif() }),
    )
    expect(response.status).toBe(201)
    const [row] = await stored()
    expect(row.screenshotKey).toBe(`feedback/${row.id}`)
    expect(row.screenshotAt?.toISOString()).toBe('2026-12-03T12:00:00.000Z')
    const file = files.get(`feedback/${row.id}`)
    expect(file?.type).toBe('image/jpeg')
    const data = file?.data ?? new Uint8Array()
    expect([...data.subarray(0, 2)]).toEqual([0xff, 0xd8])
    expect([...data.subarray(-2)]).toEqual([0xff, 0xd9])
    const hasApp1 = data.some(
      (byte, index) => byte === 0xff && data[index + 1] === 0xe1,
    )
    expect(hasApp1).toBe(false)
  })

  it('takes an empty file field as no screenshot', async () => {
    const { response } = await send(
      request(message, { screenshot: new Blob([]) }),
    )
    expect(response.status).toBe(201)
    expect((await stored())[0].screenshotKey).toBeNull()
  })

  it('refuses a screenshot whose structure cannot be walked', async () => {
    const cut = Buffer.from(TINY_JPEG_BASE64, 'base64').subarray(0, 200)
    const { response } = await send(
      request(message, { screenshot: new Blob([cut]) }),
    )
    expect(response.status).toBe(400)
    expect(files.size).toBe(0)
  })

  it('refuses another origin, and no origin', async () => {
    for (const origin of ['https://evil.example', null]) {
      const { response, json } = await send(request(message, { origin }))
      expect(response.status).toBe(403)
      expect(json).toEqual({ status: 'forbidden' })
    }
    expect(await stored()).toEqual([])
  })

  it('answers 429 when the limiter refuses', async () => {
    limiter = { limit: () => Promise.resolve({ success: false }) }
    const { response, json } = await send(request())
    expect(response.status).toBe(429)
    expect(json).toEqual({ status: 'slow-down' })
    expect(await stored()).toEqual([])
  })

  it('goes on when the limiter itself fails', async () => {
    limiter = { limit: () => Promise.reject(new Error('down')) }
    expect((await send(request())).response.status).toBe(201)
  })

  it('answers 503 without a database, or without storage for a screenshot', async () => {
    expect((await send(request(), 'ann', { db: null })).response.status).toBe(
      503,
    )
    const { response, json } = await send(
      request(message, { screenshot: jpegWithExif() }),
      'ann',
      { storage: null },
    )
    expect(response.status).toBe(503)
    expect(json).toEqual({ status: 'unavailable' })
    expect(await stored()).toEqual([])
  })

  it('answers 503 and keeps no file when the message cannot be stored', async () => {
    const failing = {
      ...db,
      insert: () => {
        throw new Error('connection refused at db.internal')
      },
    } as unknown as ProjectsDb
    const { response, json } = await send(
      request(message, { screenshot: jpegWithExif() }),
      'ann',
      { db: failing },
    )
    expect(response.status).toBe(503)
    expect(json).toEqual({ status: 'unavailable' })
    expect(files.size).toBe(0)
  })

  it('answers 503 when the storage refuses the screenshot, and stores nothing', async () => {
    storage.put = () => Promise.reject(new Error('storage down'))
    const { response } = await send(
      request(message, { screenshot: jpegWithExif() }),
    )
    expect(response.status).toBe(503)
    expect(await stored()).toEqual([])
  })

  it('tells the owner through waitUntil, after the row is stored', async () => {
    let rowsWhenNotified = -1
    notify = async (row) => {
      rowsWhenNotified = (await stored()).length
      notified.push(row)
    }
    await send(request())
    expect(waited).toHaveLength(1)
    await Promise.all(waited)
    expect(rowsWhenNotified).toBe(1)
    const [row] = await stored()
    expect(notified).toEqual([row])
  })

  it('answers 201 when telling the owner fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    notify = () => Promise.reject(new Error('mail down'))
    const { response } = await send(request())
    expect(response.status).toBe(201)
    await expect(Promise.all(waited)).resolves.toBeDefined()
    expect(log).toHaveBeenCalled()
    log.mockRestore()
  })

  it('takes only POST', async () => {
    const { response } = await send(
      new Request(URL, { method: 'GET', headers: { origin: ORIGIN } }),
    )
    expect(response.status).toBe(405)
  })
})

describe('answerFeedbackContext', () => {
  it("gives the visitor's country from Cloudflare", async () => {
    const req = new Request(`${URL}/context`)
    Object.defineProperty(req, 'cf', { value: { country: 'CZ' } })
    const response = answerFeedbackContext(req)
    expect(await response.json()).toEqual({ country: 'CZ' })
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('gives null where Cloudflare says nothing usable', async () => {
    expect(
      await answerFeedbackContext(new Request(`${URL}/context`)).json(),
    ).toEqual({ country: null })
    for (const country of ['XX', 'T1', 'cz-', 7]) {
      const req = new Request(`${URL}/context`)
      Object.defineProperty(req, 'cf', { value: { country } })
      expect(await answerFeedbackContext(req).json()).toEqual({ country: null })
    }
  })
})
