import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { aiGenerations } from '#/db/schema'
import { accessOf, decideAccess, requestAccess } from '#/server/aiAccess/store'
import { answerPlanDraftsRequest } from './api'
import { forgetDraftsOf } from './forget'
import { planDraftRunsOver } from './runs'
import { SAMPLE_DRAFT } from './fixtures/sampleDraft'
import { requestBody } from './fixtures/request'
import { standInFetch } from './fixtures/fetch'
import { memoryObjects } from './fixtures/memoryRun'
import { fullStream, refusalStream } from './fixtures/streams'
import type { ProjectsDb } from '#/server/projects/store'
import type { PlanDraftsContext } from './api'
import type { StandInAnswer } from './fixtures/fetch'

const ORIGIN = 'https://app.test'
const URL_ = `${ORIGIN}/api/plan-drafts`
const START = Date.parse('2026-12-07T10:00:00Z')
const ID = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

let db: ProjectsDb
let clock: number
let ids: number

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  clock = START
  ids = 0
})

async function approve(ownerId: string, count: number) {
  await requestAccess(
    db,
    { ownerId, email: `${ownerId}@example.com`, note: null },
    new Date(START),
  )
  await decideAccess(db, ownerId, { kind: 'approve', count }, new Date(START))
}

/** `hold`: the API answers only once it settles (a call in flight). */
function setUp(
  answer: StandInAnswer = { stream: fullStream() },
  hold?: Promise<void>,
) {
  const stand = standInFetch(answer)
  const objects = memoryObjects({
    db,
    apiKey: 'key',
    fetch: async (url, init) => {
      await hold
      return stand.fetch(url, init)
    },
    now: () => clock,
  })
  const runs = planDraftRunsOver((id) => objects.objectOf(id))
  const context = (
    overrides: Partial<PlanDraftsContext> = {},
  ): PlanDraftsContext => ({
    userId: 'ann',
    db,
    enabled: true,
    runs,
    newId: () => ID(++ids),
    now: () => new Date(clock),
    ...overrides,
  })
  return { stand, objects, runs, context }
}

function post(
  body: unknown = requestBody(),
  headers: Record<string, string> = {},
) {
  const text = JSON.stringify(body)
  return new Request(URL_, {
    method: 'POST',
    headers: {
      origin: ORIGIN,
      'x-owner-id': 'ann',
      'content-type': 'application/json',
      'content-length': String(text.length),
      ...headers,
    },
    body: text,
  })
}
const get = (path = '', headers: Record<string, string> = {}) =>
  new Request(`${URL_}${path}`, {
    headers: { 'x-owner-id': 'ann', ...headers },
  })
const json = async (response: Response) =>
  (await response.json()) as Record<string, unknown>

describe('POST /api/plan-drafts', () => {
  it('starts a generation and answers with its id and the attempts left', async () => {
    await approve('ann', 5)
    const { context, objects } = setUp()
    const response = await answerPlanDraftsRequest(post(), context())
    expect(response.status).toBe(202)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await json(response)).toEqual({ id: ID(1), attemptsLeft: 4 })
    await objects.settled()
  })

  it.each([
    [
      'another origin',
      () => post(requestBody(), { origin: 'https://evil.test' }),
      403,
      'forbidden',
    ],
    ['no origin', () => post(requestBody(), { origin: '' }), 403, 'forbidden'],
    [
      'another account named',
      () => post(requestBody(), { 'x-owner-id': 'bob' }),
      409,
      'other-user',
    ],
    [
      'a body over 20 MB',
      () => post(requestBody(), { 'content-length': String(21 * 1024 * 1024) }),
      413,
      'too-large',
    ],
    ['tiles not as they must be', () => post({ tiles: [] }), 400, 'invalid'],
  ])('refuses %s', async (_name, request, status, name) => {
    await approve('ann', 5)
    const { context, stand } = setUp()
    const response = await answerPlanDraftsRequest(request(), context())
    expect(response.status).toBe(status)
    expect(await json(response)).toEqual({ status: name })
    expect(stand.calls).toHaveLength(0)
    expect((await accessOf(db, 'ann'))?.used).toBe(0)
  })

  it('lets an account start at most as often as the limiter allows', async () => {
    await approve('ann', 5)
    const { context, stand } = setUp()
    const keys: string[] = []
    const response = await answerPlanDraftsRequest(
      post(),
      context({
        limiter: {
          limit: ({ key }) => {
            keys.push(key)
            return Promise.resolve({ success: false })
          },
        },
      }),
    )
    expect([response.status, await json(response)]).toEqual([
      429,
      { status: 'slow-down' },
    ])
    expect(keys).toEqual(['ann'])
    expect(stand.calls).toHaveLength(0)
    expect((await accessOf(db, 'ann'))?.used).toBe(0)
  })

  it('lets a start through when the limiter fails', async () => {
    await approve('ann', 5)
    const { context, objects } = setUp()
    const response = await answerPlanDraftsRequest(
      post(),
      context({ limiter: { limit: () => Promise.reject(new Error('down')) } }),
    )
    expect(response.status).toBe(202)
    await objects.settled()
  })

  it('does not limit reading', async () => {
    const { context } = setUp()
    const response = await answerPlanDraftsRequest(
      get(),
      context({
        limiter: { limit: () => Promise.resolve({ success: false }) },
      }),
    )
    expect(response.status).toBe(200)
  })

  it('refuses a guest', async () => {
    const { context } = setUp()
    const response = await answerPlanDraftsRequest(
      post(),
      context({ userId: null }),
    )
    expect(response.status).toBe(401)
  })

  it('is unavailable while the switch is off, without a database or objects', async () => {
    await approve('ann', 5)
    const { context, stand } = setUp()
    for (const off of [{ enabled: false }, { db: null }, { runs: null }]) {
      const response = await answerPlanDraftsRequest(post(), context(off))
      expect(response.status).toBe(503)
      expect(await json(response)).toEqual({ status: 'unavailable' })
    }
    expect(stand.calls).toHaveLength(0)
  })

  it('says no-access without approved access, and no-attempts when none is left', async () => {
    const { context } = setUp()
    let response = await answerPlanDraftsRequest(post(), context())
    expect([response.status, await json(response)]).toEqual([
      403,
      { status: 'no-access' },
    ])
    await requestAccess(
      db,
      { ownerId: 'ann', email: 'a@example.com', note: null },
      new Date(START),
    )
    response = await answerPlanDraftsRequest(post(), context())
    expect(await json(response)).toEqual({ status: 'no-access' })
    await decideAccess(
      db,
      'ann',
      { kind: 'approve', count: 1 },
      new Date(START),
    )
    await decideAccess(db, 'ann', { kind: 'revoke' }, new Date(START))
    response = await answerPlanDraftsRequest(post(), context())
    expect(await json(response)).toEqual({ status: 'no-access' })
    await decideAccess(
      db,
      'ann',
      { kind: 'approve', count: 1 },
      new Date(START),
    )
    const { objects } = setUp()
    response = await answerPlanDraftsRequest(post(), context())
    expect(response.status).toBe(202)
    await objects.settled()
    response = await answerPlanDraftsRequest(post(), context())
    expect([response.status, await json(response)]).toEqual([
      403,
      { status: 'no-attempts' },
    ])
  })

  it('is unavailable once the month’s spend leaves no room for one more call', async () => {
    await approve('ann', 5)
    await db.insert(aiGenerations).values({
      ownerId: 'bob',
      status: 'done',
      model: 'claude-opus-5-5',
      costMicroUsd: 85_000_000 - 428_000 + 1,
      startedAt: new Date(START),
    })
    const { context, stand } = setUp()
    const response = await answerPlanDraftsRequest(post(), context())
    expect([response.status, await json(response)]).toEqual([
      503,
      { status: 'unavailable' },
    ])
    expect(stand.calls).toHaveLength(0)
    expect((await accessOf(db, 'ann'))?.used).toBe(0)
  })

  it('gives back an attempt lost over 10 minutes ago before it checks', async () => {
    await approve('ann', 1)
    await db.insert(aiGenerations).values({
      id: ID(99),
      ownerId: 'ann',
      status: 'running',
      model: 'claude-opus-5-5',
      startedAt: new Date(START - 11 * 60_000),
    })
    await db.update((await import('#/db/schema')).aiAccess).set({ used: 1 })
    const { context, objects } = setUp()
    const response = await answerPlanDraftsRequest(post(), context())
    expect(response.status).toBe(202)
    await objects.settled()
  })
})

describe('GET /api/plan-drafts/<id>', () => {
  it('follows a generation to its draft', async () => {
    await approve('ann', 5)
    let answer: () => void = () => undefined
    const { context, objects } = setUp(
      { stream: fullStream() },
      new Promise((resolve) => (answer = resolve)),
    )
    await answerPlanDraftsRequest(post(), context())
    // The object has not read the stream yet.
    const running = await answerPlanDraftsRequest(
      get(`/${ID(1)}`),
      context(),
      ID(1),
    )
    expect(await json(running)).toEqual({
      state: 'running',
      phase: 'waiting',
      rooms: 0,
      openings: 0,
      startedAt: new Date(START).toISOString(),
    })
    answer()
    await objects.settled()
    const done = await answerPlanDraftsRequest(
      get(`/${ID(1)}`),
      context(),
      ID(1),
    )
    expect(done.status).toBe(200)
    expect(await json(done)).toEqual({
      state: 'done',
      draft: SAMPLE_DRAFT,
      attemptsLeft: 4,
    })
  })

  it('says a counted failure and one given back', async () => {
    await approve('ann', 5)
    const refused = setUp({ stream: refusalStream() })
    await answerPlanDraftsRequest(post(), refused.context())
    await refused.objects.settled()
    expect(
      await json(
        await answerPlanDraftsRequest(get(), refused.context(), ID(1)),
      ),
    ).toEqual({
      state: 'failed',
      reason: 'failed',
      counted: true,
      attemptsLeft: 4,
    })
    const down = setUp({ status: 529, text: '' })
    await answerPlanDraftsRequest(post(), down.context({ newId: () => ID(2) }))
    await down.objects.settled()
    expect(
      await json(await answerPlanDraftsRequest(get(), down.context(), ID(2))),
    ).toEqual({
      state: 'failed',
      reason: 'unavailable',
      counted: false,
      attemptsLeft: 4,
    })
  })

  it('says lost when a run never finished', async () => {
    await approve('ann', 5)
    const { context } = setUp()
    await db.insert(aiGenerations).values({
      id: ID(7),
      ownerId: 'ann',
      status: 'running',
      model: 'claude-opus-5-5',
      startedAt: new Date(START),
    })
    clock = START + 11 * 60_000
    expect(
      await json(await answerPlanDraftsRequest(get(), context(), ID(7))),
    ).toMatchObject({
      state: 'failed',
      reason: 'unavailable',
      counted: false,
    })
  })

  it('is not found for another account, an id that is not one, or after 30 days', async () => {
    await approve('ann', 5)
    const { context, objects } = setUp()
    await answerPlanDraftsRequest(post(), context())
    await objects.settled()
    const bob = context({ userId: 'bob' })
    expect(
      (
        await answerPlanDraftsRequest(
          get('', { 'x-owner-id': 'bob' }),
          bob,
          ID(1),
        )
      ).status,
    ).toBe(404)
    expect(
      (await answerPlanDraftsRequest(get(), context(), 'nope')).status,
    ).toBe(404)
    clock = START + 31 * 86_400_000
    expect(
      (await answerPlanDraftsRequest(get(), context(), ID(1))).status,
    ).toBe(404)
  })

  it('is not found once the object has forgotten', async () => {
    await approve('ann', 5)
    const { context, objects, runs } = setUp()
    await answerPlanDraftsRequest(post(), context())
    await objects.settled()
    await runs.forget(ID(1))
    expect(
      (await answerPlanDraftsRequest(get(), context(), ID(1))).status,
    ).toBe(404)
  })

  it('refuses a POST to one generation', async () => {
    const { context } = setUp()
    expect(
      (await answerPlanDraftsRequest(post(), context(), ID(1))).status,
    ).toBe(405)
  })
})

describe('GET /api/plan-drafts', () => {
  it('lists the account’s generations, newest first, and says the feature is on', async () => {
    await approve('ann', 5)
    const { context, objects } = setUp()
    await answerPlanDraftsRequest(post(), context())
    await objects.settled()
    clock = START + 60_000
    let answer: () => void = () => undefined
    const later = setUp(
      { stream: fullStream() },
      new Promise((resolve) => (answer = resolve)),
    )
    await answerPlanDraftsRequest(post(), later.context({ newId: () => ID(2) }))
    const response = await answerPlanDraftsRequest(get(), context())
    expect(await json(response)).toEqual({
      enabled: true,
      drafts: [
        {
          id: ID(2),
          state: 'running',
          startedAt: new Date(START + 60_000).toISOString(),
        },
        { id: ID(1), state: 'done', startedAt: new Date(START).toISOString() },
      ],
    })
    answer()
    await later.objects.settled()
  })

  it('says the feature is off, reading nothing, while the switch is off', async () => {
    const { context } = setUp()
    const response = await answerPlanDraftsRequest(
      get(),
      context({ enabled: false, db: null }),
    )
    expect(await json(response)).toEqual({ enabled: false, drafts: [] })
  })

  it('refuses a guest and another account', async () => {
    const { context } = setUp()
    expect(
      (await answerPlanDraftsRequest(get(), context({ userId: null }))).status,
    ).toBe(401)
    expect(
      (
        await answerPlanDraftsRequest(
          get('', { 'x-owner-id': 'bob' }),
          context(),
        )
      ).status,
    ).toBe(409)
  })
})

describe('forgetDraftsOf', () => {
  it('tells every object of the account to forget', async () => {
    await approve('ann', 5)
    const { context, objects, runs } = setUp()
    await answerPlanDraftsRequest(post(), context())
    await answerPlanDraftsRequest(post(), context())
    await objects.settled()
    expect(await forgetDraftsOf(db, 'ann', runs)).toBe(2)
    expect(objects.objectOf(ID(1)).storage.data.size).toBe(0)
    expect(objects.objectOf(ID(2)).storage.data.size).toBe(0)
    expect(await forgetDraftsOf(db, 'bob', runs)).toBe(0)
  })

  it('throws when an object cannot be told, or there are none to tell', async () => {
    await approve('ann', 5)
    const { context, objects } = setUp()
    await answerPlanDraftsRequest(post(), context())
    await objects.settled()
    const deaf = planDraftRunsOver(() => ({
      fetch: () => Promise.reject(new Error('down')),
    }))
    await expect(forgetDraftsOf(db, 'ann', deaf)).rejects.toThrow()
    await expect(forgetDraftsOf(db, 'ann', null)).rejects.toThrow()
  })
})
