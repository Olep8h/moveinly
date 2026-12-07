import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { aiGenerations } from '#/db/schema'
import { requestAccess } from '#/server/aiAccess/store'
import { answerAttemptList, answerAttemptResult } from './adminApi'
import { SAMPLE_DRAFT } from './fixtures/sampleDraft'
import type { AdminAttempt } from './adminApi'
import type { AdminContext } from '#/server/admin/api'
import type { ProjectsDb } from '#/server/projects/store'
import type { PlanDraftRuns } from './runs'
import type { RunStatus } from './runObject'

const ORIGIN = 'https://app.test'
const OWNER = 'owner-1'
const NOW = new Date('2026-12-07T12:00:00Z')
const ID = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  await requestAccess(
    db,
    { ownerId: 'ann', email: 'ann@example.com', note: null },
    NOW,
  )
  await db.insert(aiGenerations).values([
    {
      id: ID(1),
      ownerId: 'ann',
      status: 'done',
      model: 'm',
      resultKey: ID(1),
      costMicroUsd: 150_000,
      startedAt: new Date('2026-12-06T10:00:00Z'),
      finishedAt: new Date('2026-12-06T10:00:41Z'),
      rooms: 2,
      openings: 3,
      warnings: ['no-scale'],
    },
    {
      id: ID(2),
      ownerId: 'bob',
      status: 'failed',
      model: 'm',
      resultKey: ID(2),
      startedAt: new Date('2026-12-07T10:00:00Z'),
      error: 'refusal',
    },
    {
      id: ID(3),
      ownerId: 'ann',
      status: 'done',
      model: 'm',
      resultKey: ID(3),
      startedAt: new Date('2026-11-01T10:00:00Z'),
    },
  ])
})

const context = (overrides: Partial<AdminContext> = {}): AdminContext => ({
  userId: OWNER,
  ownerIds: OWNER,
  db,
  storage: null,
  now: () => NOW,
  ...overrides,
})

const runsAnswering = (
  status: RunStatus,
): PlanDraftRuns & { asked: string[] } => {
  const asked: string[] = []
  return {
    asked,
    start: () => Promise.reject(new Error('not here')),
    status: (id) => {
      asked.push(id)
      return Promise.resolve(status)
    },
    forget: () => Promise.resolve(true),
  }
}

const list = (query = '') =>
  new Request(`${ORIGIN}/api/admin/ai-generations${query}`)

describe('GET /api/admin/ai-generations', () => {
  it('lists the attempts newest first, with the limit', async () => {
    const response = await answerAttemptList(list(), context())
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const body = (await response.json()) as {
      attempts: AdminAttempt[]
      limit: number
    }
    expect(body.limit).toBe(100)
    expect(body.attempts.map((row) => row.id)).toEqual([ID(2), ID(1), ID(3)])
    expect(body.attempts[1]).toEqual({
      id: ID(1),
      ownerId: 'ann',
      email: 'ann@example.com',
      status: 'done',
      costMicroUsd: 150_000,
      startedAt: '2026-12-06T10:00:00.000Z',
      finishedAt: '2026-12-06T10:00:41.000Z',
      rooms: 2,
      openings: 3,
      warnings: ['no-scale'],
      error: null,
      resultKept: true,
    })
    expect(body.attempts[0].email).toBeNull()
    // A failed attempt says why, as its code.
    expect(body.attempts[0].error).toBe('refusal')
  })

  it('filters by account; an empty value is no filter', async () => {
    const one = (await (
      await answerAttemptList(list('?owner=bob'), context())
    ).json()) as { attempts: AdminAttempt[] }
    expect(one.attempts.map((row) => row.id)).toEqual([ID(2)])
    const all = (await (
      await answerAttemptList(list('?owner='), context())
    ).json()) as { attempts: AdminAttempt[] }
    expect(all.attempts).toHaveLength(3)
  })

  it('refuses an unknown parameter', async () => {
    expect((await answerAttemptList(list('?who=x'), context())).status).toBe(
      400,
    )
  })

  it('is not found for anyone but the owner, and not there without a database', async () => {
    const response = await answerAttemptList(list(), context({ userId: 'ann' }))
    expect(response.status).toBe(404)
    expect(
      (await answerAttemptList(list(), context({ db: null }))).status,
    ).toBe(503)
  })
})

describe('GET /api/admin/ai-generations/<id>/result', () => {
  it('answers the kept answer as JSON, never cached or sniffed', async () => {
    const runs = runsAnswering({ state: 'done', draft: SAMPLE_DRAFT })
    const response = await answerAttemptResult(ID(1), context(), runs)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe(
      'application/json; charset=utf-8',
    )
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(await response.json()).toEqual(SAMPLE_DRAFT)
    expect(runs.asked).toEqual([ID(1)])
  })

  it('is not found when the answer is not kept, not done, or the object forgot it', async () => {
    const runs = runsAnswering({ state: 'done', draft: SAMPLE_DRAFT })
    for (const id of [ID(2), ID(3), ID(9), 'not-an-id'])
      expect((await answerAttemptResult(id, context(), runs)).status).toBe(404)
    expect(runs.asked).toEqual([])
    const forgotten = runsAnswering({ state: 'none' })
    expect(
      (await answerAttemptResult(ID(1), context(), forgotten)).status,
    ).toBe(404)
  })

  it('is not there without the objects, and not found for anyone else', async () => {
    expect((await answerAttemptResult(ID(1), context(), null)).status).toBe(503)
    const runs = runsAnswering({ state: 'done', draft: SAMPLE_DRAFT })
    expect(
      (await answerAttemptResult(ID(1), context({ userId: 'ann' }), runs))
        .status,
    ).toBe(404)
    expect(runs.asked).toEqual([])
  })

  it('is unavailable when the object cannot be asked', async () => {
    const runs: PlanDraftRuns = {
      start: () => Promise.reject(new Error('no')),
      status: () => Promise.reject(new Error('status 500')),
      forget: () => Promise.resolve(false),
    }
    expect((await answerAttemptResult(ID(1), context(), runs)).status).toBe(503)
  })
})
