// Access to "Plan from a picture (beta)" in Postgres: one row per account (`ai_access`) and the
// generations log (`ai_generations`, written by S2). Plain functions over a database; the request
// was already checked (`api.ts`, `adminApi.ts`). Production's driver runs one statement per
// request without transactions, so every change here is a single statement.
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm'
import { aiAccess, aiGenerations } from '#/db/schema'
import { WORST_CASE_MICRO_USD } from '#/server/planDrafts/cost'
import type { ProjectsDb } from '#/server/projects/store'
import type { AiAccessStatus } from './limits'

export type AiAccessRow = Omit<typeof aiAccess.$inferSelect, 'status'> & {
  status: AiAccessStatus
}

/** The owner's list shows at most this many, newest first. */
export const AI_LIST_LIMIT = 200

export type AiListFilter = 'waiting' | 'approved' | 'all'

/** What the owner can do with an account's access. */
export type AiDecision =
  | { kind: 'approve'; count: number }
  | { kind: 'reject' }
  | { kind: 'add'; count: number }
  | { kind: 'revoke' }

export type AiDecisionResult =
  | { result: 'ok'; access: AiAccessRow }
  | { result: 'wrong-state'; access: AiAccessRow }
  | { result: 'not-found' }

const rowOf = (row: typeof aiAccess.$inferSelect): AiAccessRow =>
  row as AiAccessRow

export async function accessOf(
  db: ProjectsDb,
  ownerId: string,
): Promise<AiAccessRow | null> {
  const rows = await db
    .select()
    .from(aiAccess)
    .where(eq(aiAccess.ownerId, ownerId))
  const row = rows.at(0)
  return row === undefined ? null : rowOf(row)
}

/**
 * An account asks for access. One row per account: asking again changes nothing (also after a
 * rejection or a revoke: the owner can still approve from the list). `isNew` only the first time,
 * so the owner is told once.
 */
export async function requestAccess(
  db: ProjectsDb,
  request: { ownerId: string; email: string; note: string | null },
  now: Date,
): Promise<{ access: AiAccessRow; isNew: boolean }> {
  const inserted = await db
    .insert(aiAccess)
    .values({ ...request, status: 'requested', requestedAt: now })
    .onConflictDoNothing({ target: aiAccess.ownerId })
    .returning()
  const row = inserted.at(0)
  if (row !== undefined) return { access: rowOf(row), isNew: true }
  const existing = await accessOf(db, request.ownerId)
  if (existing === null) throw new Error('ai_access row vanished')
  return { access: existing, isNew: false }
}

/** The states a decision applies to, and what it sets. */
function changeOf(decision: AiDecision) {
  switch (decision.kind) {
    // A rejected or revoked account may be approved later: the new attempts come on top of those used.
    case 'approve':
      return {
        from: ['requested', 'rejected', 'revoked'],
        set: {
          status: 'approved',
          granted: sql`${aiAccess.used} + ${decision.count}`,
        },
      }
    case 'reject':
      return { from: ['requested'], set: { status: 'rejected' } }
    case 'add':
      return {
        from: ['approved'],
        set: { granted: sql`${aiAccess.granted} + ${decision.count}` },
      }
    // What is left ends at once; an attempt already running finishes (S2).
    case 'revoke':
      return {
        from: ['approved'],
        set: { status: 'revoked', granted: sql`${aiAccess.used}` },
      }
  }
}

/** The owner's decision, as one statement; `wrong-state` when the account's state does not allow it. */
export async function decideAccess(
  db: ProjectsDb,
  ownerId: string,
  decision: AiDecision,
  now: Date,
): Promise<AiDecisionResult> {
  const change = changeOf(decision)
  const updated = await db
    .update(aiAccess)
    .set({ ...change.set, decidedAt: now })
    .where(
      and(eq(aiAccess.ownerId, ownerId), inArray(aiAccess.status, change.from)),
    )
    .returning()
  const row = updated.at(0)
  if (row !== undefined) return { result: 'ok', access: rowOf(row) }
  const existing = await accessOf(db, ownerId)
  return existing === null
    ? { result: 'not-found' }
    : { result: 'wrong-state', access: existing }
}

/** An account's attempts, oldest first: what was tried and when; no pictures, no answers. */
export async function attemptsOf(
  db: ProjectsDb,
  ownerId: string,
): Promise<
  Array<{
    status: string
    model: string
    startedAt: Date
    finishedAt: Date | null
  }>
> {
  return db
    .select({
      status: aiGenerations.status,
      model: aiGenerations.model,
      startedAt: aiGenerations.startedAt,
      finishedAt: aiGenerations.finishedAt,
    })
    .from(aiGenerations)
    .where(eq(aiGenerations.ownerId, ownerId))
    .orderBy(aiGenerations.startedAt)
}

export async function listAiAccess(
  db: ProjectsDb,
  filter: AiListFilter,
): Promise<AiAccessRow[]> {
  const rows = await db
    .select()
    .from(aiAccess)
    .where(
      filter === 'waiting'
        ? eq(aiAccess.status, 'requested')
        : filter === 'approved'
          ? eq(aiAccess.status, 'approved')
          : undefined,
    )
    .orderBy(desc(aiAccess.requestedAt), desc(aiAccess.ownerId))
    .limit(AI_LIST_LIMIT)
  return rows.map(rowOf)
}

/** The attempts not yet used in all grants (a revoked grant has none left). */
export async function attemptsLeft(db: ProjectsDb): Promise<number> {
  const [row] = await db
    .select({
      left: sql<string | null>`sum(${aiAccess.granted} - ${aiAccess.used})`,
    })
    .from(aiAccess)
    .where(eq(aiAccess.status, 'approved'))
  return Number(row.left ?? 0)
}

/** The first moment of `now`'s month, in UTC. */
export const monthStartOf = (now: Date): Date =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))

/**
 * A generation's cost for the month's sum: what it cost, or, while it has none (running, or lost
 * with the call perhaps paid), the most one call can cost.
 */
export const spendOfGeneration = sql<number>`coalesce(${aiGenerations.costMicroUsd}, ${WORST_CASE_MICRO_USD})`

/** What the generations started this UTC month cost, in millionths of a dollar. */
export async function aiSpendThisMonth(
  db: ProjectsDb,
  now: Date,
): Promise<number> {
  const [row] = await db
    .select({
      spent: sql<string | null>`sum(${spendOfGeneration})`,
    })
    .from(aiGenerations)
    .where(gte(aiGenerations.startedAt, monthStartOf(now)))
  return Number(row.spent ?? 0)
}

/** Whom a generation belongs to once its account is gone. */
export const REMOVED_OWNER = 'removed'

/**
 * Removes an account's request (closing it, or `DELETE /api/ai-access`) and keeps its generations
 * only as anonymous spend, in one statement: their owner becomes `removed`, the object's name and
 * the error go, so the month's cap still counts the money paid. Their objects were told to forget
 * first (S2). A call still in flight finishes on its anonymous row.
 */
export async function removeAiAccessOf(
  db: ProjectsDb,
  ownerId: string,
): Promise<{ access: number; generations: number }> {
  const result = await db.execute<{ access: number; generations: number }>(sql`
    with kept_generations as (
      update ${aiGenerations}
      set owner_id = ${REMOVED_OWNER}, result_key = null, error = null
      where ${aiGenerations.ownerId} = ${ownerId}
      returning 1
    ), removed_access as (
      delete from ${aiAccess} where ${aiAccess.ownerId} = ${ownerId} returning 1
    )
    select
      (select count(*) from removed_access)::int as access,
      (select count(*) from kept_generations)::int as generations
  `)
  const row = rowsOf<{ access: number; generations: number }>(result).at(0)
  return {
    access: Number(row?.access ?? 0),
    generations: Number(row?.generations ?? 0),
  }
}

/** `execute` answers rows directly (neon-http) or as `{ rows }` (PGlite). */
function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[]
  const rows = (result as { rows?: unknown } | null)?.rows
  return Array.isArray(rows) ? (rows as T[]) : []
}
