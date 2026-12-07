import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { aiGenerations } from '#/db/schema'
import { removeAiAccessOf, requestAccess } from '#/server/aiAccess/store'
import {
  ATTEMPTS_LOG_LIMIT,
  OTHER_ERROR,
  keptResultKeyOf,
  listAttempts,
  shownErrorOf,
} from './attemptsLog'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb
const NOW = new Date('2026-12-07T10:00:00Z')
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000)
const ID = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
  for (const ownerId of ['ann', 'bob'])
    await requestAccess(
      db,
      { ownerId, email: `${ownerId}@example.com`, note: null },
      daysAgo(40),
    )
})

const generation = (
  n: number,
  ownerId: string,
  status: string,
  startedAt: Date,
  extra: Partial<typeof aiGenerations.$inferInsert> = {},
) => ({
  id: ID(n),
  ownerId,
  status,
  model: 'm',
  resultKey: ID(n),
  startedAt,
  ...extra,
})

describe('listAttempts', () => {
  it('lists every attempt newest first with the address and what was shown', async () => {
    await db.insert(aiGenerations).values([
      generation(1, 'ann', 'done', daysAgo(2), {
        costMicroUsd: 150_000,
        finishedAt: new Date(daysAgo(2).getTime() + 38_000),
        rooms: 4,
        openings: 9,
        warnings: ['no-scale', 'area-mismatch'],
      }),
      generation(2, 'bob', 'refunded', daysAgo(1), { costMicroUsd: 0 }),
      generation(3, 'ann', 'running', NOW),
    ])
    const rows = await listAttempts(db, {}, NOW)
    expect(rows.map((row) => row.id)).toEqual([ID(3), ID(2), ID(1)])
    expect(rows[2]).toEqual({
      id: ID(1),
      ownerId: 'ann',
      email: 'ann@example.com',
      status: 'done',
      costMicroUsd: 150_000,
      startedAt: daysAgo(2),
      finishedAt: new Date(daysAgo(2).getTime() + 38_000),
      rooms: 4,
      openings: 9,
      warnings: ['no-scale', 'area-mismatch'],
      error: null,
      resultKept: true,
    })
    expect(rows[0]).toMatchObject({
      status: 'running',
      rooms: null,
      warnings: null,
      resultKept: false,
    })
    expect(rows[1].resultKept).toBe(false)
  })

  it('says why an attempt did not end in a draft, as its code', async () => {
    await db.insert(aiGenerations).values([
      generation(1, 'ann', 'failed', daysAgo(4), { error: 'max-tokens' }),
      generation(2, 'ann', 'refunded', daysAgo(3), {
        error: 'stream-overloaded_error',
      }),
      generation(3, 'bob', 'lost', daysAgo(2), { error: 'lost' }),
      // Not a code (never written so, but the log does not trust it): shown as `other`.
      generation(4, 'bob', 'failed', daysAgo(1), {
        error: 'The model said: <b>no</b>',
      }),
    ])
    const rows = await listAttempts(db, {}, NOW)
    expect(rows.map((row) => row.error)).toEqual([
      OTHER_ERROR,
      'lost',
      'stream-overloaded_error',
      'max-tokens',
    ])
  })

  it('filters by account', async () => {
    await db
      .insert(aiGenerations)
      .values([
        generation(1, 'ann', 'done', daysAgo(2)),
        generation(2, 'bob', 'failed', daysAgo(1)),
      ])
    const rows = await listAttempts(db, { ownerId: 'bob' }, NOW)
    expect(rows.map((row) => row.id)).toEqual([ID(2)])
  })

  it('says an answer is kept only for 30 days', async () => {
    await db
      .insert(aiGenerations)
      .values([
        generation(1, 'ann', 'done', daysAgo(31)),
        generation(2, 'ann', 'done', daysAgo(29)),
      ])
    const rows = await listAttempts(db, {}, NOW)
    expect(rows.map((row) => row.resultKept)).toEqual([true, false])
  })

  it('keeps a closed account’s attempts without an address or an answer', async () => {
    await db.insert(aiGenerations).values(
      generation(1, 'ann', 'done', daysAgo(1), {
        rooms: 2,
        openings: 3,
        warnings: ['sketch'],
      }),
    )
    await removeAiAccessOf(db, 'ann')
    expect(await listAttempts(db, {}, NOW)).toMatchObject([
      {
        ownerId: null,
        email: null,
        rooms: 2,
        openings: 3,
        warnings: ['sketch'],
        resultKept: false,
      },
    ])
  })

  it('stops at the limit', async () => {
    await db
      .insert(aiGenerations)
      .values(
        Array.from({ length: ATTEMPTS_LOG_LIMIT + 3 }, (_, i) =>
          generation(i + 1, 'ann', 'done', daysAgo(i / 100)),
        ),
      )
    expect(await listAttempts(db, {}, NOW)).toHaveLength(ATTEMPTS_LOG_LIMIT)
  })
})

describe('shownErrorOf', () => {
  it('keeps every code the writers store', () => {
    for (const code of [
      'refusal',
      'max-tokens',
      'schema',
      'stream-broken',
      'stream-empty',
      'stream-overloaded_error',
      'stop-pause_turn',
      'stop-none',
      'lost',
      'network',
      'internal',
      'rate-limited',
      'overloaded',
      'server',
      'auth',
      'spend-limit',
      'invalid-request',
      'http-418',
    ])
      expect(shownErrorOf(code)).toBe(code)
    expect(shownErrorOf(null)).toBeNull()
  })

  it('shows anything else as `other`', () => {
    for (const text of [
      '',
      'Stop',
      'stop-model said no',
      'stream-<script>',
      `stop-${'x'.repeat(80)}`,
      '-leading-dash',
    ])
      expect(shownErrorOf(text)).toBe(OTHER_ERROR)
  })
})

describe('keptResultKeyOf', () => {
  it('names the object of a done attempt while it is kept', async () => {
    await db
      .insert(aiGenerations)
      .values([
        generation(1, 'ann', 'done', daysAgo(1)),
        generation(2, 'ann', 'failed', daysAgo(1)),
        generation(3, 'ann', 'done', daysAgo(31)),
      ])
    expect(await keptResultKeyOf(db, ID(1), NOW)).toBe(ID(1))
    expect(await keptResultKeyOf(db, ID(2), NOW)).toBeNull()
    expect(await keptResultKeyOf(db, ID(3), NOW)).toBeNull()
    expect(await keptResultKeyOf(db, ID(9), NOW)).toBeNull()
  })
})
