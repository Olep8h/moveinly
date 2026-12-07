import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { aiAccess, aiGenerations } from '#/db/schema'
import {
  AI_LIST_LIMIT,
  accessOf,
  aiSpendThisMonth,
  attemptsLeft,
  decideAccess,
  listAiAccess,
  REMOVED_OWNER,
  removeAiAccessOf,
  requestAccess,
} from './store'
import { WORST_CASE_MICRO_USD } from '#/server/planDrafts/cost'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

const at = (iso: string) => new Date(iso)
const NOW = at('2026-12-06T10:00:00Z')
const ann = { ownerId: 'ann', email: 'ann@example.com', note: 'A flat in Brno' }

describe('requestAccess', () => {
  it('stores one request per account, with the address and the note', async () => {
    const first = await requestAccess(db, ann, NOW)
    expect(first.isNew).toBe(true)
    expect(first.access).toMatchObject({
      ownerId: 'ann',
      email: 'ann@example.com',
      note: 'A flat in Brno',
      status: 'requested',
      granted: 0,
      used: 0,
      requestedAt: NOW,
      decidedAt: null,
    })
  })

  it('changes nothing when asked twice', async () => {
    await requestAccess(db, ann, NOW)
    const again = await requestAccess(
      db,
      { ...ann, email: 'other@example.com', note: 'again' },
      at('2026-12-07T10:00:00Z'),
    )
    expect(again.isNew).toBe(false)
    expect(again.access).toMatchObject({
      email: 'ann@example.com',
      note: 'A flat in Brno',
      requestedAt: NOW,
    })
    expect(await db.select().from(aiAccess)).toHaveLength(1)
  })

  it('takes no new request after a rejection or a revoke', async () => {
    await requestAccess(db, ann, NOW)
    await decideAccess(db, 'ann', { kind: 'reject' }, NOW)
    const again = await requestAccess(db, ann, NOW)
    expect(again).toMatchObject({
      isNew: false,
      access: { status: 'rejected' },
    })

    await decideAccess(db, 'ann', { kind: 'approve', count: 2 }, NOW)
    await decideAccess(db, 'ann', { kind: 'revoke' }, NOW)
    expect((await requestAccess(db, ann, NOW)).access.status).toBe('revoked')
  })

  it('keeps a missing note as none', async () => {
    const { access } = await requestAccess(
      db,
      { ownerId: 'bob', email: 'bob@example.com', note: null },
      NOW,
    )
    expect(access.note).toBeNull()
  })
})

describe('decideAccess', () => {
  const later = at('2026-12-06T12:00:00Z')

  it('approves a request with a number of attempts', async () => {
    await requestAccess(db, ann, NOW)
    const answer = await decideAccess(
      db,
      'ann',
      { kind: 'approve', count: 5 },
      later,
    )
    expect(answer).toMatchObject({
      result: 'ok',
      access: { status: 'approved', granted: 5, used: 0, decidedAt: later },
    })
  })

  it('approves a rejected or revoked account with the attempts on top of those used', async () => {
    await requestAccess(db, ann, NOW)
    await decideAccess(db, 'ann', { kind: 'approve', count: 5 }, NOW)
    await db.update(aiAccess).set({ used: 3 })
    await decideAccess(db, 'ann', { kind: 'revoke' }, NOW)
    expect(await accessOf(db, 'ann')).toMatchObject({
      status: 'revoked',
      granted: 3,
      used: 3,
    })
    const answer = await decideAccess(
      db,
      'ann',
      { kind: 'approve', count: 4 },
      later,
    )
    expect(answer).toMatchObject({
      result: 'ok',
      access: { status: 'approved', granted: 7, used: 3 },
    })

    await requestAccess(db, { ...ann, ownerId: 'cid' }, NOW)
    await decideAccess(db, 'cid', { kind: 'reject' }, NOW)
    expect(
      await decideAccess(db, 'cid', { kind: 'approve', count: 2 }, later),
    ).toMatchObject({ result: 'ok', access: { granted: 2 } })
  })

  it('does not approve twice: more attempts are added instead', async () => {
    await requestAccess(db, ann, NOW)
    await decideAccess(db, 'ann', { kind: 'approve', count: 5 }, NOW)
    expect(
      await decideAccess(db, 'ann', { kind: 'approve', count: 5 }, later),
    ).toMatchObject({ result: 'wrong-state', access: { granted: 5 } })
    expect(
      await decideAccess(db, 'ann', { kind: 'add', count: 3 }, later),
    ).toMatchObject({
      result: 'ok',
      access: { status: 'approved', granted: 8, decidedAt: later },
    })
  })

  it('adds attempts only to an approved account', async () => {
    await requestAccess(db, ann, NOW)
    expect(
      await decideAccess(db, 'ann', { kind: 'add', count: 3 }, later),
    ).toMatchObject({ result: 'wrong-state', access: { granted: 0 } })
  })

  it('rejects only a waiting request', async () => {
    await requestAccess(db, ann, NOW)
    expect(
      await decideAccess(db, 'ann', { kind: 'reject' }, later),
    ).toMatchObject({
      result: 'ok',
      access: { status: 'rejected', granted: 0, decidedAt: later },
    })
    await decideAccess(db, 'ann', { kind: 'approve', count: 1 }, later)
    expect(
      await decideAccess(db, 'ann', { kind: 'reject' }, later),
    ).toMatchObject({ result: 'wrong-state' })
  })

  it('revokes at once: what is left is gone', async () => {
    await requestAccess(db, ann, NOW)
    await decideAccess(db, 'ann', { kind: 'approve', count: 5 }, NOW)
    await db.update(aiAccess).set({ used: 2 })
    expect(
      await decideAccess(db, 'ann', { kind: 'revoke' }, later),
    ).toMatchObject({
      result: 'ok',
      access: { status: 'revoked', granted: 2, used: 2, decidedAt: later },
    })
    expect(
      await decideAccess(db, 'ann', { kind: 'revoke' }, later),
    ).toMatchObject({ result: 'wrong-state' })
  })

  it('says when there is no such account', async () => {
    expect(
      await decideAccess(db, 'nobody', { kind: 'approve', count: 1 }, NOW),
    ).toEqual({ result: 'not-found' })
  })
})

describe('the owner list', () => {
  it('lists newest first, waiting, approved or all', async () => {
    await requestAccess(db, ann, at('2026-12-01T10:00:00Z'))
    await requestAccess(
      db,
      { ownerId: 'bob', email: 'bob@example.com', note: null },
      at('2026-12-03T10:00:00Z'),
    )
    await requestAccess(
      db,
      { ownerId: 'cid', email: 'cid@example.com', note: null },
      at('2026-12-02T10:00:00Z'),
    )
    await decideAccess(db, 'cid', { kind: 'approve', count: 5 }, NOW)

    const all = await listAiAccess(db, 'all')
    expect(all.map((row) => row.ownerId)).toEqual(['bob', 'cid', 'ann'])
    expect(
      (await listAiAccess(db, 'waiting')).map((row) => row.ownerId),
    ).toEqual(['bob', 'ann'])
    expect(
      (await listAiAccess(db, 'approved')).map((row) => row.ownerId),
    ).toEqual(['cid'])
    expect(AI_LIST_LIMIT).toBe(200)
  })

  it('sums the attempts left in all grants', async () => {
    expect(await attemptsLeft(db)).toBe(0)
    await requestAccess(db, ann, NOW)
    await requestAccess(
      db,
      { ownerId: 'bob', email: 'bob@example.com', note: null },
      NOW,
    )
    await decideAccess(db, 'ann', { kind: 'approve', count: 5 }, NOW)
    await decideAccess(db, 'bob', { kind: 'approve', count: 3 }, NOW)
    await db.update(aiAccess).set({ used: 1 })
    expect(await attemptsLeft(db)).toBe(6)
    await decideAccess(db, 'bob', { kind: 'revoke' }, NOW)
    expect(await attemptsLeft(db)).toBe(4)
  })

  it("sums this UTC month's spend", async () => {
    expect(await aiSpendThisMonth(db, NOW)).toBe(0)
    const run = (startedAt: string, cost: number | null) => ({
      ownerId: 'ann',
      status: 'done',
      model: 'claude-opus-5-5',
      costMicroUsd: cost,
      startedAt: at(startedAt),
    })
    await db
      .insert(aiGenerations)
      .values([
        run('2026-11-30T23:59:59Z', 900_000),
        run('2026-12-01T00:00:00Z', 150_000),
        run('2026-12-05T08:00:00Z', 160_000),
        run('2026-12-05T09:00:00Z', null),
      ])
    // A row with no cost yet (running, or lost) counts as the most one call can cost.
    expect(await aiSpendThisMonth(db, NOW)).toBe(310_000 + WORST_CASE_MICRO_USD)
  })
})

describe('removeAiAccessOf', () => {
  it("removes the account's request and keeps its generations only as anonymous spend", async () => {
    await requestAccess(db, ann, NOW)
    await requestAccess(
      db,
      { ownerId: 'bob', email: 'bob@example.com', note: null },
      NOW,
    )
    await db.insert(aiGenerations).values([
      {
        ownerId: 'ann',
        status: 'done',
        model: 'm',
        costMicroUsd: 150_000,
        resultKey: 'k1',
        startedAt: NOW,
        rooms: 4,
        openings: 7,
        warnings: ['no-scale'],
      },
      {
        ownerId: 'ann',
        status: 'failed',
        model: 'm',
        costMicroUsd: 100_000,
        error: 'refusal',
        resultKey: 'k2',
        startedAt: NOW,
      },
      { ownerId: 'bob', status: 'done', model: 'm', resultKey: 'k3' },
    ])
    const spent = await aiSpendThisMonth(db, NOW)
    expect(await removeAiAccessOf(db, 'ann')).toEqual({
      access: 1,
      generations: 2,
    })
    expect(await accessOf(db, 'ann')).toBeNull()
    expect(await accessOf(db, 'bob')).not.toBeNull()
    const rows = await db.select().from(aiGenerations)
    expect(rows.filter((row) => row.ownerId === 'ann')).toHaveLength(0)
    expect(
      rows
        .filter((row) => row.ownerId === REMOVED_OWNER)
        .map((row) => [row.costMicroUsd, row.resultKey, row.error]),
    ).toEqual([
      [150_000, null, null],
      [100_000, null, null],
    ])
    // The owner's log keeps the counts and codes (nothing personal) with the anonymous row.
    expect(
      rows
        .filter((row) => row.ownerId === REMOVED_OWNER)
        .map((row) => [row.rooms, row.openings, row.warnings]),
    ).toEqual([
      [4, 7, ['no-scale']],
      [null, null, null],
    ])
    // The month's spend stays: the money was paid.
    expect(await aiSpendThisMonth(db, NOW)).toBe(spent)
    expect(await removeAiAccessOf(db, 'ann')).toEqual({
      access: 0,
      generations: 0,
    })
  })
})
