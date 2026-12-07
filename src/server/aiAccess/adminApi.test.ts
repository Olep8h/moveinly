import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { aiAccess, aiGenerations } from '#/db/schema'
import { answerAiRequestAction, answerAiRequestList } from './adminApi'
import { accessOf, decideAccess, requestAccess } from './store'
import type { AdminAiRequest } from './adminApi'
import type { AdminContext } from '#/server/admin/api'
import type { ProjectsDb } from '#/server/projects/store'

const ORIGIN = 'https://app.test'
const OWNER = 'owner-1'
const NOW = new Date('2026-12-06T12:00:00Z')

let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

const context = (overrides: Partial<AdminContext> = {}): AdminContext => ({
  userId: OWNER,
  ownerIds: OWNER,
  db,
  storage: null,
  now: () => NOW,
  ...overrides,
})

const list = (query = '') =>
  new Request(`${ORIGIN}/api/admin/ai-requests${query}`)
const act = (
  ownerId: string,
  action: string,
  body?: unknown,
  origin: string | null = ORIGIN,
) =>
  new Request(`${ORIGIN}/api/admin/ai-requests/${ownerId}/${action}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(origin === null ? {} : { origin }),
    },
    body:
      body === undefined
        ? undefined
        : typeof body === 'string'
          ? body
          : JSON.stringify(body),
  })

const ask = (ownerId: string, at: string) =>
  requestAccess(
    db,
    { ownerId, email: `${ownerId}@example.com`, note: `from ${ownerId}` },
    new Date(at),
  )

async function listed(response: Response) {
  expect(response.status).toBe(200)
  return (await response.json()) as {
    requests: AdminAiRequest[]
    limit: number
    spend: { microUsd: number; capUsd: number }
    attemptsLeft: number
  }
}

describe('GET /api/admin/ai-requests', () => {
  it('lists the waiting requests by default, newest first, with the spend and the attempts left', async () => {
    await ask('ann', '2026-12-01T10:00:00Z')
    await ask('bob', '2026-12-03T10:00:00Z')
    await ask('cid', '2026-12-02T10:00:00Z')
    await decideAccess(db, 'cid', { kind: 'approve', count: 5 }, NOW)
    await db.insert(aiGenerations).values([
      {
        ownerId: 'cid',
        status: 'done',
        model: 'm',
        costMicroUsd: 150_000,
        startedAt: new Date('2026-12-05T10:00:00Z'),
      },
      {
        ownerId: 'cid',
        status: 'done',
        model: 'm',
        costMicroUsd: 999_000,
        startedAt: new Date('2026-11-05T10:00:00Z'),
      },
    ])

    const body = await listed(await answerAiRequestList(list(), context()))
    expect(body.requests.map((row) => row.ownerId)).toEqual(['bob', 'ann'])
    expect(body.requests[0]).toEqual({
      ownerId: 'bob',
      email: 'bob@example.com',
      note: 'from bob',
      state: 'requested',
      granted: 0,
      used: 0,
      requestedAt: '2026-12-03T10:00:00.000Z',
      decidedAt: null,
    })
    expect(body.limit).toBe(200)
    expect(body.spend).toEqual({ microUsd: 150_000, capUsd: 85 })
    expect(body.attemptsLeft).toBe(5)

    const approved = await listed(
      await answerAiRequestList(list('?state=approved'), context()),
    )
    expect(approved.requests.map((row) => row.ownerId)).toEqual(['cid'])
    const all = await listed(
      await answerAiRequestList(list('?state=all'), context()),
    )
    expect(all.requests).toHaveLength(3)
    const blank = await listed(
      await answerAiRequestList(list('?state='), context()),
    )
    expect(blank.requests).toHaveLength(2)
  })

  it('refuses an unknown filter', async () => {
    expect(
      (await answerAiRequestList(list('?state=gone'), context())).status,
    ).toBe(400)
    expect(
      (await answerAiRequestList(list('?other=1'), context())).status,
    ).toBe(400)
  })
})

describe('POST /api/admin/ai-requests/<owner>/<action>', () => {
  it('approves with a number, adds, revokes and approves again', async () => {
    await ask('ann', '2026-12-01T10:00:00Z')
    const approved = await answerAiRequestAction(
      act('ann', 'approve', { count: 5 }),
      'ann',
      'approve',
      context(),
    )
    expect(approved.status).toBe(200)
    expect(await approved.json()).toMatchObject({
      status: 'ok',
      request: { state: 'approved', granted: 5, used: 0 },
    })
    await answerAiRequestAction(
      act('ann', 'add', { count: 3 }),
      'ann',
      'add',
      context(),
    )
    expect(await accessOf(db, 'ann')).toMatchObject({ granted: 8 })
    await db.update(aiAccess).set({ used: 2 })
    await answerAiRequestAction(
      act('ann', 'revoke'),
      'ann',
      'revoke',
      context(),
    )
    expect(await accessOf(db, 'ann')).toMatchObject({
      status: 'revoked',
      granted: 2,
    })
    await answerAiRequestAction(
      act('ann', 'approve', { count: 1 }),
      'ann',
      'approve',
      context(),
    )
    expect(await accessOf(db, 'ann')).toMatchObject({
      status: 'approved',
      granted: 3,
      used: 2,
    })
  })

  it('rejects a waiting request, with or without an empty body', async () => {
    await ask('ann', '2026-12-01T10:00:00Z')
    const response = await answerAiRequestAction(
      act('ann', 'reject', {}),
      'ann',
      'reject',
      context(),
    )
    expect(response.status).toBe(200)
    expect((await accessOf(db, 'ann'))?.status).toBe('rejected')
  })

  it('answers 409 for an action the state does not allow, 404 for no such account', async () => {
    await ask('ann', '2026-12-01T10:00:00Z')
    const add = await answerAiRequestAction(
      act('ann', 'add', { count: 3 }),
      'ann',
      'add',
      context(),
    )
    expect(add.status).toBe(409)
    expect(await add.json()).toMatchObject({
      status: 'wrong-state',
      request: { state: 'requested' },
    })
    const missing = await answerAiRequestAction(
      act('zed', 'reject'),
      'zed',
      'reject',
      context(),
    )
    expect(missing.status).toBe(404)
    expect(await missing.json()).toEqual({ status: 'not-found' })
  })

  it('takes a whole number of attempts from 1 to 50, only where one is asked for', async () => {
    await ask('ann', '2026-12-01T10:00:00Z')
    for (const body of [
      undefined,
      {},
      { count: 0 },
      { count: 51 },
      { count: 2.5 },
      { count: '5' },
      { count: 5, extra: true },
      'nonsense',
    ]) {
      const response = await answerAiRequestAction(
        act('ann', 'approve', body),
        'ann',
        'approve',
        context(),
      )
      expect(response.status).toBe(400)
    }
    const withCount = await answerAiRequestAction(
      act('ann', 'reject', { count: 5 }),
      'ann',
      'reject',
      context(),
    )
    expect(withCount.status).toBe(400)
    expect((await accessOf(db, 'ann'))?.status).toBe('requested')
    const fifty = await answerAiRequestAction(
      act('ann', 'approve', { count: 50 }),
      'ann',
      'approve',
      context(),
    )
    expect(fifty.status).toBe(200)
  })

  it('refuses an unknown action, and a write from another origin', async () => {
    await ask('ann', '2026-12-01T10:00:00Z')
    expect(
      (
        await answerAiRequestAction(
          act('ann', 'delete'),
          'ann',
          'delete',
          context(),
        )
      ).status,
    ).toBe(400)
    expect(
      (
        await answerAiRequestAction(
          act('ann', 'reject', undefined, 'https://evil.test'),
          'ann',
          'reject',
          context(),
        )
      ).status,
    ).toBe(403)
    expect((await accessOf(db, 'ann'))?.status).toBe('requested')
  })
})

describe('only the owner', () => {
  it('answers "not found" to anyone else, and does nothing', async () => {
    await ask('ann', '2026-12-01T10:00:00Z')
    for (const ctx of [
      context({ userId: 'ann' }),
      context({ userId: null }),
      context({ ownerIds: undefined }),
    ]) {
      for (const response of [
        await answerAiRequestList(list(), ctx),
        await answerAiRequestAction(
          act('ann', 'approve', { count: 5 }),
          'ann',
          'approve',
          ctx,
        ),
      ]) {
        expect(response.status).toBe(404)
        expect(await response.text()).toBe('Not Found')
      }
    }
    expect((await accessOf(db, 'ann'))?.status).toBe('requested')
  })

  it('answers 503 without a database', async () => {
    expect(
      (await answerAiRequestList(list(), context({ db: null }))).status,
    ).toBe(503)
  })
})
