import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { aiGenerations } from '#/db/schema'
import { accessOf, decideAccess, requestAccess } from '#/server/aiAccess/store'
import { AI_MONTHLY_CAP_MICRO_USD } from '#/server/aiAccess/limits'
import { DAY_MS } from './limits'
import { onRunAlarm } from './runObject'
import { planDraftRunsOver } from './runs'
import { SAMPLE_DRAFT } from './fixtures/sampleDraft'
import { SHEET, requestBody } from './fixtures/request'
import { generationSummaryOf } from './summary'
import { standInFetch } from './fixtures/fetch'
import { memoryObjects } from './fixtures/memoryRun'
import { fullStream, maxTokensStream } from './fixtures/streams'
import type { ProjectsDb } from '#/server/projects/store'
import type { StandInAnswer } from './fixtures/fetch'

let db: ProjectsDb
let clock: number
const START = Date.parse('2026-12-07T10:00:00Z')
const ID = '00000000-0000-4000-8000-000000000001'

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  clock = START
  await requestAccess(
    db,
    { ownerId: 'ann', email: 'ann@example.com', note: null },
    new Date(START),
  )
  await decideAccess(db, 'ann', { kind: 'approve', count: 5 }, new Date(START))
})

function setUp(
  answer: StandInAnswer | (() => StandInAnswer),
  apiKey: string | null = 'key',
) {
  const stand = standInFetch(answer)
  const objects = memoryObjects({
    db,
    apiKey,
    fetch: stand.fetch,
    now: () => clock,
  })
  const runs = planDraftRunsOver((id) => objects.objectOf(id))
  return { stand, objects, runs }
}

const startRequest = (body: unknown = requestBody()) =>
  new Request('https://app.test/api/plan-drafts', {
    method: 'POST',
    headers: {
      'x-owner-id': 'ann',
      cookie: 'session=secret',
      'content-type': 'application/json',
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })

const rowOf = async () => (await db.select().from(aiGenerations)).at(0)

describe('the generation object', () => {
  it('takes an attempt, answers at once and keeps the draft when the call ends', async () => {
    const { runs, objects, stand } = setUp({ stream: fullStream() })
    const response = await runs.start(ID, startRequest())
    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({ id: ID, attemptsLeft: 4 })
    await objects.settled()
    expect(stand.calls).toHaveLength(1)
    expect(await runs.status(ID)).toEqual({
      state: 'done',
      draft: SAMPLE_DRAFT,
    })
    expect(await rowOf()).toMatchObject({
      status: 'done',
      inputTokens: 21_000,
      outputTokens: 4000,
      costMicroUsd: 164_000,
      resultKey: ID,
    })
    // What the person is shown, counted on the sheet that was sent: codes, no text.
    const summary = generationSummaryOf(SAMPLE_DRAFT, SHEET)
    expect(summary.rooms).toBeGreaterThan(0)
    expect(await rowOf()).toMatchObject(summary)
    const object = objects.objectOf(ID)
    // The tiles are never stored; the answer is kept 30 days.
    expect([...object.storage.data.keys()].sort()).toEqual(['draft', 'meta'])
    expect(object.storage.alarm).toBe(START + 30 * DAY_MS)
  })

  it('shows the progress while the answer comes', async () => {
    const { runs, objects } = setUp({ stream: fullStream() })
    const object = objects.objectOf(ID)
    await runs.start(ID, startRequest())
    // Before the first byte is read, the object waits.
    expect(await runs.status(ID)).toEqual({
      state: 'running',
      phase: 'waiting',
      rooms: 0,
      openings: 0,
      startedAt: new Date(START).toISOString(),
    })
    object.memory.live = {
      phase: 'writing',
      text: JSON.stringify(SAMPLE_DRAFT).slice(0, 700),
    }
    expect(await runs.status(ID)).toMatchObject({
      state: 'running',
      phase: 'writing',
      rooms: 2,
    })
    await objects.settled()
  })

  it('records a counted failure', async () => {
    const { runs, objects } = setUp({ stream: maxTokensStream() })
    await runs.start(ID, startRequest())
    await objects.settled()
    expect(await runs.status(ID)).toEqual({
      state: 'failed',
      reason: 'failed',
      counted: true,
    })
    expect(await rowOf()).toMatchObject({
      status: 'failed',
      error: 'max-tokens',
    })
    expect((await accessOf(db, 'ann'))?.used).toBe(1)
  })

  it('gives the attempt back when the API is overloaded', async () => {
    const { runs, objects } = setUp({ status: 529, text: '' })
    await runs.start(ID, startRequest())
    await objects.settled()
    expect(await runs.status(ID)).toEqual({
      state: 'failed',
      reason: 'unavailable',
      counted: false,
    })
    expect(await rowOf()).toMatchObject({
      status: 'refunded',
      error: 'overloaded',
    })
    expect((await accessOf(db, 'ann'))?.used).toBe(0)
  })

  it('never sends the browser’s cookie to the object', async () => {
    const { objects } = setUp({ stream: fullStream() })
    const seen: string[] = []
    const runs = planDraftRunsOver((id) => ({
      fetch: (request) => {
        seen.push(
          request.headers.get('cookie') ?? 'none',
          request.headers.get('x-generation-id') ?? '',
        )
        return objects.objectOf(id).fetch(request)
      },
    }))
    await runs.start(ID, startRequest())
    await objects.settled()
    expect(seen).toEqual(['none', ID])
  })

  it.each([
    ['not JSON', '{tiles'],
    ['tiles that are not as they must be', { ...requestBody(), width: 5 }],
  ])('refuses a body that is %s, taking nothing', async (_name, body) => {
    const { runs, stand } = setUp({ stream: fullStream() })
    const response = await runs.start(ID, startRequest(body))
    expect(response.status).toBe(400)
    expect(stand.calls).toHaveLength(0)
    expect(await rowOf()).toBeUndefined()
    expect((await accessOf(db, 'ann'))?.used).toBe(0)
  })

  it('takes nothing when no attempt is left', async () => {
    await decideAccess(db, 'ann', { kind: 'revoke' }, new Date(START))
    const { runs, stand } = setUp({ stream: fullStream() })
    const response = await runs.start(ID, startRequest())
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ status: 'no-attempts' })
    expect(stand.calls).toHaveLength(0)
  })

  it('is unavailable, taking nothing, when the call could pass the monthly cap', async () => {
    await db.insert(aiGenerations).values({
      ownerId: 'bob',
      status: 'done',
      model: 'claude-opus-5-5',
      costMicroUsd: AI_MONTHLY_CAP_MICRO_USD,
      startedAt: new Date(START),
    })
    const { runs, stand } = setUp({ stream: fullStream() })
    const response = await runs.start(ID, startRequest())
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ status: 'unavailable' })
    expect(stand.calls).toHaveLength(0)
    expect((await accessOf(db, 'ann'))?.used).toBe(0)
  })

  it('is unavailable without a key', async () => {
    const { runs } = setUp({ stream: fullStream() }, null)
    expect((await runs.start(ID, startRequest())).status).toBe(503)
  })

  it('forgets everything, also a run still in flight', async () => {
    let finish: (answer: StandInAnswer) => void = () => undefined
    const later = new Promise<StandInAnswer>((resolve) => (finish = resolve))
    const stand = standInFetch({ stream: fullStream() })
    const objects = memoryObjects({
      db,
      apiKey: 'key',
      fetch: async (url, init) => {
        await later
        return stand.fetch(url, init)
      },
      now: () => clock,
    })
    const runs = planDraftRunsOver((id) => objects.objectOf(id))
    await runs.start(ID, startRequest())
    expect(await runs.forget(ID)).toBe(true)
    finish({ stream: fullStream() })
    await objects.settled()
    const object = objects.objectOf(ID)
    expect(object.storage.data.size).toBe(0)
    expect(object.storage.alarm).toBeNull()
    expect(await runs.status(ID)).toEqual({ state: 'none' })
  })

  it('removes the answer when its 30 days are over', async () => {
    const { runs, objects } = setUp({ stream: fullStream() })
    await runs.start(ID, startRequest())
    await objects.settled()
    const object = objects.objectOf(ID)
    clock = START + 29 * DAY_MS
    await onRunAlarm(
      { storage: object.storage, now: () => clock },
      object.memory,
    )
    expect(object.storage.alarm).toBe(START + 30 * DAY_MS)
    clock = START + 30 * DAY_MS
    await onRunAlarm(
      { storage: object.storage, now: () => clock },
      object.memory,
    )
    expect(object.storage.data.size).toBe(0)
  })

  it('marks a run that never finished as lost after 11 minutes, not counted', async () => {
    const { runs, objects } = setUp({ stream: fullStream() })
    const object = objects.objectOf(ID)
    await object.storage.put('meta', {
      ownerId: 'ann',
      startedAt: START,
      state: 'running',
    })
    clock = START + 5 * 60_000
    await onRunAlarm(
      { storage: object.storage, now: () => clock },
      object.memory,
    )
    expect(object.storage.alarm).toBe(START + 11 * 60_000)
    clock = START + 11 * 60_000
    await onRunAlarm(
      { storage: object.storage, now: () => clock },
      object.memory,
    )
    expect(await runs.status(ID)).toEqual({
      state: 'failed',
      reason: 'unavailable',
      counted: false,
    })
    expect(object.storage.alarm).toBe(clock + 30 * DAY_MS)
  })
})
