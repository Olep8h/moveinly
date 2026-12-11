import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { aiGenerations } from '#/db/schema'
import {
  accessOf,
  aiSpendThisMonth,
  decideAccess,
  removeAiAccessOf,
  requestAccess,
} from '#/server/aiAccess/store'
import {
  finishGeneration,
  generationKeysOf,
  generationOf,
  listGenerations,
  reserveGeneration,
  sweepStaleGenerations,
} from './generations'
import { AI_MONTHLY_CAP_MICRO_USD } from '#/server/aiAccess/limits'
import { WORST_CASE_MICRO_USD } from './cost'
import type { ProjectsDb } from '#/server/projects/store'
import type { DraftOutcome } from './generate'

let db: ProjectsDb
const NOW = new Date('2026-12-07T10:00:00Z')
const minutes = (n: number) => new Date(NOW.getTime() + n * 60_000)
const ID = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const MODEL = 'claude-opus-5-5'

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

async function approve(ownerId: string, count: number) {
  await requestAccess(
    db,
    { ownerId, email: `${ownerId}@example.com`, note: null },
    NOW,
  )
  await decideAccess(db, ownerId, { kind: 'approve', count }, NOW)
}

const used = async (ownerId: string) => (await accessOf(db, ownerId))?.used
const row = async (id: string) =>
  (await db.select().from(aiGenerations)).find((r) => r.id === id)

const done: DraftOutcome = {
  kind: 'done',
  draft: {
    labels: [],
    kind: 'not-a-plan',
    levelsOnSheet: 0,
    warnings: [],
    scale: { mmPerPixel: null, source: 'none', evidence: '', readings: [] },
    outline: null,
    rooms: [],
    openings: [],
  },
  usage: { input_tokens: 20_000, output_tokens: 3000 },
  costMicroUsd: 140_000,
}
const refunded: DraftOutcome = {
  kind: 'refunded',
  error: 'overloaded',
  usage: null,
  costMicroUsd: 0,
}

describe('reserveGeneration', () => {
  it('takes one attempt and records a running generation', async () => {
    await approve('ann', 2)
    expect(
      await reserveGeneration(
        db,
        { id: ID(1), ownerId: 'ann', model: MODEL },
        NOW,
      ),
    ).toEqual({ result: 'ok', attemptsLeft: 1 })
    expect(await used('ann')).toBe(1)
    expect(await row(ID(1))).toMatchObject({
      ownerId: 'ann',
      status: 'running',
      model: MODEL,
      resultKey: ID(1),
      startedAt: NOW,
    })
  })

  it('takes nothing when no attempt is left, or without approved access', async () => {
    await approve('ann', 1)
    await reserveGeneration(
      db,
      { id: ID(1), ownerId: 'ann', model: MODEL },
      NOW,
    )
    expect(
      await reserveGeneration(
        db,
        { id: ID(2), ownerId: 'ann', model: MODEL },
        NOW,
      ),
    ).toEqual({ result: 'no-attempts' })
    await requestAccess(
      db,
      { ownerId: 'bob', email: 'bob@example.com', note: null },
      NOW,
    )
    expect(
      await reserveGeneration(
        db,
        { id: ID(3), ownerId: 'bob', model: MODEL },
        NOW,
      ),
    ).toEqual({ result: 'no-attempts' })
    expect(
      await reserveGeneration(
        db,
        { id: ID(4), ownerId: 'nobody', model: MODEL },
        NOW,
      ),
    ).toEqual({ result: 'no-attempts' })
    expect(await db.select().from(aiGenerations)).toHaveLength(1)
    expect(await used('ann')).toBe(1)
  })

  it('gives the last attempt to one of two tabs at once', async () => {
    await approve('ann', 1)
    const both = await Promise.all([
      reserveGeneration(db, { id: ID(1), ownerId: 'ann', model: MODEL }, NOW),
      reserveGeneration(db, { id: ID(2), ownerId: 'ann', model: MODEL }, NOW),
    ])
    expect(both.filter((r) => r.result === 'ok')).toHaveLength(1)
    expect(await used('ann')).toBe(1)
  })
})

describe('reserveGeneration and the monthly cap', () => {
  const spent = (costMicroUsd: number | null) =>
    db.insert(aiGenerations).values({
      ownerId: 'bob',
      status: costMicroUsd === null ? 'running' : 'done',
      model: MODEL,
      costMicroUsd,
      startedAt: NOW,
    })

  it('refuses, taking nothing, when this call could pass the cap', async () => {
    await approve('ann', 5)
    await spent(AI_MONTHLY_CAP_MICRO_USD - WORST_CASE_MICRO_USD + 1)
    expect(
      await reserveGeneration(
        db,
        { id: ID(1), ownerId: 'ann', model: MODEL },
        NOW,
      ),
    ).toEqual({ result: 'over-cap' })
    expect(await used('ann')).toBe(0)
    expect(await row(ID(1))).toBeUndefined()
  })

  it('takes the last call that fits under the cap', async () => {
    await approve('ann', 5)
    await spent(AI_MONTHLY_CAP_MICRO_USD - WORST_CASE_MICRO_USD)
    expect(
      (
        await reserveGeneration(
          db,
          { id: ID(1), ownerId: 'ann', model: MODEL },
          NOW,
        )
      ).result,
    ).toBe('ok')
  })

  it('counts the calls still running at the most they can cost', async () => {
    await approve('ann', 5)
    await spent(AI_MONTHLY_CAP_MICRO_USD - 2 * WORST_CASE_MICRO_USD)
    await spent(null)
    expect(
      (
        await reserveGeneration(
          db,
          { id: ID(1), ownerId: 'ann', model: MODEL },
          NOW,
        )
      ).result,
    ).toBe('ok')
    // Now two calls without a cost: the next one could pass the cap.
    expect(
      (
        await reserveGeneration(
          db,
          { id: ID(2), ownerId: 'ann', model: MODEL },
          NOW,
        )
      ).result,
    ).toBe('over-cap')
  })

  it('counts only this UTC month', async () => {
    await approve('ann', 5)
    await db.insert(aiGenerations).values({
      ownerId: 'bob',
      status: 'done',
      model: MODEL,
      costMicroUsd: AI_MONTHLY_CAP_MICRO_USD,
      startedAt: new Date('2026-11-30T23:00:00Z'),
    })
    expect(
      (
        await reserveGeneration(
          db,
          { id: ID(1), ownerId: 'ann', model: MODEL },
          NOW,
        )
      ).result,
    ).toBe('ok')
  })
})

describe('finishGeneration', () => {
  beforeEach(async () => {
    await approve('ann', 5)
    await reserveGeneration(
      db,
      { id: ID(1), ownerId: 'ann', model: MODEL },
      NOW,
    )
  })

  it('keeps a counted attempt and records the spend', async () => {
    await finishGeneration(db, ID(1), done, minutes(1))
    expect(await row(ID(1))).toMatchObject({
      status: 'done',
      inputTokens: 20_000,
      outputTokens: 3000,
      costMicroUsd: 140_000,
      error: null,
      finishedAt: minutes(1),
    })
    expect(await used('ann')).toBe(1)
  })

  it('records what the person was shown, for a draft only', async () => {
    await finishGeneration(db, ID(1), done, minutes(1), {
      rooms: 3,
      openings: 5,
      warnings: ['no-scale', 'area-mismatch'],
    })
    expect(await row(ID(1))).toMatchObject({
      rooms: 3,
      openings: 5,
      warnings: ['no-scale', 'area-mismatch'],
    })
    await reserveGeneration(
      db,
      { id: ID(2), ownerId: 'ann', model: MODEL },
      NOW,
    )
    await finishGeneration(
      db,
      ID(2),
      { kind: 'failed', error: 'refusal', usage: null, costMicroUsd: 1 },
      minutes(1),
      { rooms: 1, openings: 1, warnings: [] },
    )
    expect(await row(ID(2))).toMatchObject({
      rooms: null,
      openings: null,
      warnings: null,
    })
  })

  it('records a failure that counts with its error', async () => {
    await finishGeneration(
      db,
      ID(1),
      { kind: 'failed', error: 'refusal', usage: null, costMicroUsd: 400_000 },
      minutes(1),
    )
    expect(await row(ID(1))).toMatchObject({
      status: 'failed',
      error: 'refusal',
      costMicroUsd: 400_000,
    })
    expect(await used('ann')).toBe(1)
  })

  it('gives the attempt back when the model never started, once', async () => {
    await finishGeneration(db, ID(1), refunded, minutes(1))
    await finishGeneration(db, ID(1), refunded, minutes(2))
    expect(await row(ID(1))).toMatchObject({
      status: 'refunded',
      error: 'overloaded',
      costMicroUsd: 0,
    })
    expect(await used('ann')).toBe(0)
  })

  it('records the spend of a run the sweep gave up, without counting it again', async () => {
    await sweepStaleGenerations(db, minutes(11))
    await finishGeneration(db, ID(1), done, minutes(12))
    expect(await row(ID(1))).toMatchObject({
      status: 'lost',
      costMicroUsd: 140_000,
    })
    expect(await used('ann')).toBe(0)
  })
})

describe('a call in flight when its account is removed', () => {
  it('counts at the worst case meanwhile, then at what it cost, on its anonymous row', async () => {
    await approve('ann', 5)
    await reserveGeneration(
      db,
      { id: ID(1), ownerId: 'ann', model: MODEL },
      NOW,
    )
    await removeAiAccessOf(db, 'ann')
    expect(await aiSpendThisMonth(db, NOW)).toBe(WORST_CASE_MICRO_USD)
    await finishGeneration(db, ID(1), done, minutes(1))
    expect(await row(ID(1))).toMatchObject({
      ownerId: 'removed',
      status: 'done',
      costMicroUsd: 140_000,
    })
    expect(await aiSpendThisMonth(db, NOW)).toBe(140_000)
  })

  it('counts at the worst case when it is never heard of again', async () => {
    await approve('ann', 5)
    await reserveGeneration(
      db,
      { id: ID(1), ownerId: 'ann', model: MODEL },
      NOW,
    )
    await removeAiAccessOf(db, 'ann')
    expect(await sweepStaleGenerations(db, minutes(11))).toBe(1)
    expect(await aiSpendThisMonth(db, NOW)).toBe(WORST_CASE_MICRO_USD)
  })
})

describe('sweepStaleGenerations', () => {
  it('gives back what has run over 10 minutes, of one account or of all', async () => {
    await approve('ann', 5)
    await approve('bob', 5)
    await reserveGeneration(
      db,
      { id: ID(1), ownerId: 'ann', model: MODEL },
      NOW,
    )
    await reserveGeneration(
      db,
      { id: ID(2), ownerId: 'ann', model: MODEL },
      NOW,
    )
    await reserveGeneration(
      db,
      { id: ID(3), ownerId: 'bob', model: MODEL },
      NOW,
    )
    await reserveGeneration(
      db,
      { id: ID(4), ownerId: 'ann', model: MODEL },
      minutes(5),
    )
    expect(await sweepStaleGenerations(db, minutes(10))).toBe(0)
    expect(await sweepStaleGenerations(db, minutes(11), 'ann')).toBe(2)
    expect(await used('ann')).toBe(1)
    expect(await used('bob')).toBe(1)
    // A lost call may have been paid: it counts as the most one call can cost.
    expect(await row(ID(1))).toMatchObject({
      status: 'lost',
      finishedAt: minutes(11),
      costMicroUsd: WORST_CASE_MICRO_USD,
    })
    expect(await sweepStaleGenerations(db, minutes(16))).toBe(2)
    expect(await used('ann')).toBe(0)
    expect(await used('bob')).toBe(0)
  })

  it('leaves finished generations alone', async () => {
    await approve('ann', 5)
    await reserveGeneration(
      db,
      { id: ID(1), ownerId: 'ann', model: MODEL },
      NOW,
    )
    await finishGeneration(db, ID(1), done, minutes(1))
    expect(await sweepStaleGenerations(db, minutes(60))).toBe(0)
    expect(await used('ann')).toBe(1)
  })
})

describe('generationOf and listGenerations', () => {
  it('shows an account its own generations of the last 30 days, newest first', async () => {
    await approve('ann', 5)
    await approve('bob', 5)
    const day = (n: number) => new Date(NOW.getTime() + n * 86_400_000)
    await reserveGeneration(
      db,
      { id: ID(1), ownerId: 'ann', model: MODEL },
      day(-31),
    )
    await reserveGeneration(
      db,
      { id: ID(2), ownerId: 'ann', model: MODEL },
      day(-2),
    )
    await reserveGeneration(
      db,
      { id: ID(3), ownerId: 'ann', model: MODEL },
      day(-1),
    )
    await reserveGeneration(
      db,
      { id: ID(4), ownerId: 'bob', model: MODEL },
      day(-1),
    )
    expect((await listGenerations(db, 'ann', NOW)).map((g) => g.id)).toEqual([
      ID(3),
      ID(2),
    ])
    expect(await generationOf(db, ID(2), 'ann', NOW)).toMatchObject({
      id: ID(2),
      status: 'running',
    })
    expect(await generationOf(db, ID(1), 'ann', NOW)).toBeNull()
    expect(await generationOf(db, ID(4), 'ann', NOW)).toBeNull()
    expect(await generationKeysOf(db, 'ann')).toHaveLength(3)
  })
})
