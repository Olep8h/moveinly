import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { aiAccess, aiGenerations } from '#/db/schema'
import { MAX_AI_ACCESS_BODY_BYTES, answerAiAccessRequest } from './api'
import { accessOf, decideAccess, requestAccess } from './store'
import type { AiAccessContext } from './api'
import type { AiAccessRow } from './store'
import type { ProjectsDb } from '#/server/projects/store'

const URL = 'https://app.test/api/ai-access'
const ORIGIN = 'https://app.test'
const NOW = new Date('2026-12-06T10:00:00Z')
const ANN = { id: 'ann', email: 'ann@example.com' }

let db: ProjectsDb
let told: AiAccessRow[]
let waited: Promise<unknown>[]

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  told = []
  waited = []
})

const context = (
  overrides: Partial<AiAccessContext> = {},
): AiAccessContext => ({
  user: ANN,
  db,
  notify: (access) => {
    told.push(access)
    return Promise.resolve()
  },
  waitUntil: (promise) => {
    promise.catch(() => undefined)
    waited.push(promise)
  },
  now: () => NOW,
  ...overrides,
})

function request(
  method: string,
  body?: unknown,
  headers: Record<string, string> = {},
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
      body === undefined
        ? undefined
        : typeof body === 'string'
          ? body
          : JSON.stringify(body),
  })
}

const json = async (response: Response) =>
  (await response.json()) as Record<string, unknown>

describe('GET /api/ai-access', () => {
  it('is none before a request', async () => {
    const response = await answerAiAccessRequest(request('GET'), context())
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await json(response)).toEqual({ status: 'ok', access: null })
  })

  it("is the account's own state, without its address", async () => {
    await requestAccess(
      db,
      { ownerId: 'ann', email: ANN.email, note: 'x' },
      NOW,
    )
    await decideAccess(db, 'ann', { kind: 'approve', count: 5 }, NOW)
    const body = await json(
      await answerAiAccessRequest(request('GET'), context()),
    )
    expect(body).toEqual({
      status: 'ok',
      access: {
        state: 'approved',
        granted: 5,
        used: 0,
        requestedAt: NOW.toISOString(),
      },
    })
  })

  it('is read without the origin, as any page read', async () => {
    const response = await answerAiAccessRequest(
      request('GET', undefined, { origin: '' }),
      context(),
    )
    expect(response.status).toBe(200)
  })
})

describe('GET /api/ai-access?export=1', () => {
  const exportRequest = () =>
    new Request(`${URL}?export=1`, {
      method: 'GET',
      headers: { 'x-owner-id': 'ann' },
    })

  it("is the account's whole record and its attempts, without pictures or answers", async () => {
    await requestAccess(
      db,
      { ownerId: 'ann', email: ANN.email, note: 'For my flat' },
      NOW,
    )
    await decideAccess(db, 'ann', { kind: 'approve', count: 5 }, NOW)
    await db.insert(aiGenerations).values({
      ownerId: 'ann',
      status: 'done',
      model: 'claude-opus-5-5',
      inputTokens: 20000,
      outputTokens: 4000,
      costMicroUsd: 160000,
      resultKey: 'ai/ann/result.json',
      startedAt: NOW,
      finishedAt: new Date('2026-12-06T10:00:40Z'),
    })
    await db.insert(aiGenerations).values({
      ownerId: 'bob',
      status: 'done',
      model: 'claude-opus-5-5',
      startedAt: NOW,
    })
    const body = await json(
      await answerAiAccessRequest(exportRequest(), context()),
    )
    expect(body).toEqual({
      status: 'ok',
      record: {
        email: ANN.email,
        note: 'For my flat',
        state: 'approved',
        granted: 5,
        used: 0,
        requestedAt: NOW.toISOString(),
        decidedAt: NOW.toISOString(),
        attempts: [
          {
            status: 'done',
            model: 'claude-opus-5-5',
            startedAt: NOW.toISOString(),
            finishedAt: '2026-12-06T10:00:40.000Z',
          },
        ],
      },
    })
  })

  it('is none for an account that never asked', async () => {
    const body = await json(
      await answerAiAccessRequest(exportRequest(), context()),
    )
    expect(body).toEqual({ status: 'ok', record: null })
  })
})

describe('POST /api/ai-access', () => {
  it('stores the request with the address from the session and tells the owner once', async () => {
    const response = await answerAiAccessRequest(
      request('POST', { note: '  A flat in Brno  ' }),
      context(),
    )
    expect(response.status).toBe(200)
    expect(await json(response)).toMatchObject({
      status: 'ok',
      access: { state: 'requested', granted: 0, used: 0 },
    })
    expect(await accessOf(db, 'ann')).toMatchObject({
      email: 'ann@example.com',
      note: 'A flat in Brno',
    })
    await Promise.all(waited)
    expect(told.map((access) => access.email)).toEqual(['ann@example.com'])

    await answerAiAccessRequest(request('POST', {}), context())
    await Promise.all(waited)
    expect(told).toHaveLength(1)
  })

  it('takes no address from the browser', async () => {
    const response = await answerAiAccessRequest(
      request('POST', { note: 'x', email: 'evil@example.com' }),
      context(),
    )
    expect(response.status).toBe(400)
    expect(await db.select().from(aiAccess)).toHaveLength(0)
  })

  it('keeps an empty note as none and an empty body as no note', async () => {
    await answerAiAccessRequest(request('POST', { note: '   ' }), context())
    expect((await accessOf(db, 'ann'))?.note).toBeNull()
    const bob = { user: { id: 'bob', email: 'bob@example.com' } }
    const response = await answerAiAccessRequest(
      request('POST', '', { 'x-owner-id': 'bob' }),
      context(bob),
    )
    expect(response.status).toBe(200)
    expect((await accessOf(db, 'bob'))?.note).toBeNull()
  })

  it('refuses a note over 500 characters, and a body that is too large', async () => {
    const long = await answerAiAccessRequest(
      request('POST', { note: 'a'.repeat(501) }),
      context(),
    )
    expect(long.status).toBe(400)
    const huge = await answerAiAccessRequest(
      request('POST', { note: 'a'.repeat(MAX_AI_ACCESS_BODY_BYTES) }),
      context(),
    )
    expect(huge.status).toBe(413)
    expect(await db.select().from(aiAccess)).toHaveLength(0)
    const longest = await answerAiAccessRequest(
      request('POST', { note: ` ${'ž'.repeat(500)} ` }),
      context(),
    )
    expect(longest.status).toBe(200)
  })

  it('refuses what is not JSON', async () => {
    const response = await answerAiAccessRequest(
      request('POST', 'note=hi'),
      context(),
    )
    expect(response.status).toBe(400)
  })

  it('answers the state after a rejection without telling the owner again', async () => {
    await requestAccess(
      db,
      { ownerId: 'ann', email: ANN.email, note: null },
      NOW,
    )
    await decideAccess(db, 'ann', { kind: 'reject' }, NOW)
    const body = await json(
      await answerAiAccessRequest(request('POST', {}), context()),
    )
    expect(body).toMatchObject({ access: { state: 'rejected' } })
    expect(told).toHaveLength(0)
  })

  it('answers even when the mail fails', async () => {
    const response = await answerAiAccessRequest(
      request('POST', {}),
      context({ notify: () => Promise.reject(new Error('Resend down')) }),
    )
    expect(response.status).toBe(200)
    await Promise.allSettled(waited)
  })

  it('needs an address in the session', async () => {
    const response = await answerAiAccessRequest(
      request('POST', {}),
      context({ user: { id: 'ann', email: null } }),
    )
    expect(response.status).toBe(409)
    expect(await json(response)).toEqual({ status: 'no-email' })
  })
})

describe('DELETE /api/ai-access', () => {
  it("removes the account's request and generations", async () => {
    await requestAccess(
      db,
      { ownerId: 'ann', email: ANN.email, note: null },
      NOW,
    )
    await db
      .insert(aiGenerations)
      .values({ ownerId: 'ann', status: 'done', model: 'm' })
    const response = await answerAiAccessRequest(request('DELETE'), context())
    expect(response.status).toBe(200)
    expect(await json(response)).toEqual({
      status: 'ok',
      removed: { access: 1, generations: 1 },
    })
    // Kept only as anonymous spend for the month's cap.
    expect(
      (await db.select().from(aiGenerations)).map((row) => row.ownerId),
    ).toEqual(['removed'])
  })

  it('has the generations’ objects forget their answers first', async () => {
    await requestAccess(
      db,
      { ownerId: 'ann', email: ANN.email, note: null },
      NOW,
    )
    const forgotten: string[] = []
    const response = await answerAiAccessRequest(
      request('DELETE'),
      context({
        forgetDrafts: (_db, ownerId) => {
          forgotten.push(ownerId)
          return Promise.resolve()
        },
      }),
    )
    expect(response.status).toBe(200)
    expect(forgotten).toEqual(['ann'])
  })

  it('removes nothing when an object cannot be told', async () => {
    await requestAccess(
      db,
      { ownerId: 'ann', email: ANN.email, note: null },
      NOW,
    )
    const response = await answerAiAccessRequest(
      request('DELETE'),
      context({ forgetDrafts: () => Promise.reject(new Error('down')) }),
    )
    expect(response.status).toBe(503)
    expect(await accessOf(db, 'ann')).not.toBeNull()
  })
})

describe('the checks, in order', () => {
  it('refuses another method', async () => {
    expect(
      (await answerAiAccessRequest(request('PUT', {}), context())).status,
    ).toBe(405)
  })

  it('refuses a write from another origin', async () => {
    for (const method of ['POST', 'DELETE']) {
      const response = await answerAiAccessRequest(
        request(method, method === 'POST' ? {} : undefined, {
          origin: 'https://evil.test',
        }),
        context(),
      )
      expect(response.status).toBe(403)
    }
    expect(await db.select().from(aiAccess)).toHaveLength(0)
  })

  it('refuses nobody, another account and no database', async () => {
    expect(
      (await answerAiAccessRequest(request('GET'), context({ user: null })))
        .status,
    ).toBe(401)
    expect(
      (
        await answerAiAccessRequest(
          request('GET', undefined, { 'x-owner-id': 'bob' }),
          context(),
        )
      ).status,
    ).toBe(409)
    expect(
      (await answerAiAccessRequest(request('GET'), context({ db: null })))
        .status,
    ).toBe(503)
  })

  it('answers a failing database as unavailable', async () => {
    const broken = {
      select: () => {
        throw new Error('connection to db.example refused')
      },
    } as unknown as ProjectsDb
    const response = await answerAiAccessRequest(
      request('GET'),
      context({ db: broken }),
    )
    expect(response.status).toBe(503)
    expect(await response.text()).not.toContain('db.example')
  })
})
