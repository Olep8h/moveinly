// The generations of "Plan from a picture" in Postgres (`ai_generations`, S1's table) and the
// attempts they use (`ai_access.used`). Production's driver runs one statement per request with no
// transactions, so every change that touches both tables is one statement (data-modifying CTEs).
// The answer itself is not here: it is in the generation's Durable Object (`result_key`).
import { and, desc, eq, gte, sql } from 'drizzle-orm'
import { aiAccess, aiGenerations } from '#/db/schema'
import { AI_MONTHLY_CAP_MICRO_USD } from '#/server/aiAccess/limits'
import { monthStartOf, spendOfGeneration } from '#/server/aiAccess/store'
import { WORST_CASE_MICRO_USD, inputTokensOf } from './cost'
import {
  DAY_MS,
  DRAFT_KEPT_DAYS,
  DRAFT_LIST_LIMIT,
  GENERATION_STATUSES,
  STALE_AFTER_MS,
} from './limits'
import type { ProjectsDb } from '#/server/projects/store'
import type { DraftOutcome } from './generate'
import type { GenerationStatus } from './limits'
import type { GenerationSummary } from './summary'

export { GENERATION_STATUSES } from './limits'
export type { GenerationStatus } from './limits'

export interface GenerationRow {
  id: string
  ownerId: string
  status: GenerationStatus
  startedAt: Date
  finishedAt: Date | null
}

const statusOf = (value: string): GenerationStatus =>
  (GENERATION_STATUSES as readonly string[]).includes(value)
    ? (value as GenerationStatus)
    : 'failed'

/** `execute` answers rows directly (neon-http) or as `{ rows }` (PGlite). */
function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[]
  const rows = (result as { rows?: unknown } | null)?.rows
  return Array.isArray(rows) ? (rows as T[]) : []
}

export type Reservation =
  | { result: 'ok'; attemptsLeft: number }
  /** No approved access with an attempt left (another tab may have taken the last). */
  | { result: 'no-attempts' }
  /** This call could take the month's spend past our cap: nothing is counted. */
  | { result: 'over-cap' }

/**
 * Takes one attempt and records the generation, in one statement, only when the account is
 * approved with an attempt left (two tabs at once cannot both take the last) and the month's
 * spend, every call without a cost counted at the most one call can cost, leaves room for this
 * call under `AI_MONTHLY_CAP_MICRO_USD`. Two accounts starting in the same instant may each see
 * the other's call not yet written, so the cap can be passed by one call per such start.
 */
export async function reserveGeneration(
  db: ProjectsDb,
  generation: { id: string; ownerId: string; model: string },
  now: Date,
): Promise<Reservation> {
  const result = await db.execute<{
    left: number | null
    inserted: number
    over_cap: boolean
  }>(sql`
    with spend as (
      select coalesce(sum(${spendOfGeneration}), 0) + ${WORST_CASE_MICRO_USD} > ${AI_MONTHLY_CAP_MICRO_USD} as over_cap
      from ${aiGenerations}
      where ${aiGenerations.startedAt} >= ${monthStartOf(now).toISOString()}::timestamptz
    ), reserved as (
      update ${aiAccess} set used = ${aiAccess.used} + 1
      where ${aiAccess.ownerId} = ${generation.ownerId}
        and ${aiAccess.status} = 'approved'
        and ${aiAccess.used} < ${aiAccess.granted}
        and not (select over_cap from spend)
      returning ${aiAccess.ownerId} as owner_id, ${aiAccess.granted} - ${aiAccess.used} as left_after
    ), inserted as (
      insert into ${aiGenerations} (id, owner_id, status, model, result_key, started_at)
      select ${generation.id}::uuid, owner_id, 'running', ${generation.model}, ${generation.id}, ${now.toISOString()}::timestamptz
      from reserved
      returning 1
    )
    select (select left_after from reserved)::int as left,
      (select count(*) from inserted)::int as inserted,
      (select over_cap from spend) as over_cap
  `)
  const row = rowsOf<{
    left: number | null
    inserted: number
    over_cap: boolean
  }>(result).at(0)
  if (row && Number(row.inserted) === 1)
    return { result: 'ok', attemptsLeft: Number(row.left ?? 0) }
  return row?.over_cap === true
    ? { result: 'over-cap' }
    : { result: 'no-attempts' }
}

/** The tokens and cost of an outcome, for the row. */
const spendOf = (outcome: DraftOutcome) => ({
  inputTokens: outcome.usage && inputTokensOf(outcome.usage),
  outputTokens: outcome.usage?.output_tokens ?? null,
  costMicroUsd: outcome.costMicroUsd,
})

/**
 * Records how a generation ended. A counted one keeps its attempt; one given back returns it in
 * the same statement. Only a running row changes state (so nothing is given back twice); a row
 * the sweep already gave up still gets the spend, so the cap sees what was paid. A `done` row also
 * gets what the person was shown (`summary`: counts and warning codes); any other keeps nulls.
 */
export async function finishGeneration(
  db: ProjectsDb,
  id: string,
  outcome: DraftOutcome,
  now: Date,
  summary: GenerationSummary | null = null,
): Promise<void> {
  const spend = spendOf(outcome)
  const error = outcome.kind === 'done' ? null : outcome.error
  let changed: number
  if (outcome.kind === 'refunded') {
    const result = await db.execute<{ finished: number }>(sql`
      with finished as (
        update ${aiGenerations}
        set status = 'refunded', error = ${error}, input_tokens = ${spend.inputTokens},
          output_tokens = ${spend.outputTokens}, cost_micro_usd = ${spend.costMicroUsd},
          finished_at = ${now.toISOString()}::timestamptz
        where ${aiGenerations.id} = ${id}::uuid and ${aiGenerations.status} = 'running'
        returning owner_id
      ), given_back as (
        update ${aiAccess} set used = greatest(${aiAccess.used} - 1, 0)
        where ${aiAccess.ownerId} in (select owner_id from finished)
        returning 1
      )
      select (select count(*) from finished)::int as finished
    `)
    changed = Number(rowsOf<{ finished: number }>(result).at(0)?.finished ?? 0)
  } else {
    const rows = await db
      .update(aiGenerations)
      .set({
        status: outcome.kind,
        error,
        ...spend,
        finishedAt: now,
        ...(outcome.kind === 'done' && summary !== null
          ? {
              rooms: summary.rooms,
              openings: summary.openings,
              warnings: summary.warnings,
            }
          : {}),
      })
      .where(and(eq(aiGenerations.id, id), eq(aiGenerations.status, 'running')))
      .returning({ id: aiGenerations.id })
    changed = rows.length
  }
  if (changed === 0)
    await db.update(aiGenerations).set(spend).where(eq(aiGenerations.id, id))
}

/**
 * Generations still running after 10 minutes never finish (the object was lost): `lost`, at the
 * most one call can cost (it may have been paid), and their attempts given back, in one statement. Of one account, or of all (the nightly job).
 */
export async function sweepStaleGenerations(
  db: ProjectsDb,
  now: Date,
  ownerId?: string,
): Promise<number> {
  const cutoff = new Date(now.getTime() - STALE_AFTER_MS).toISOString()
  const ofOwner =
    ownerId === undefined
      ? sql``
      : sql`and ${aiGenerations.ownerId} = ${ownerId}`
  const result = await db.execute<{ lost: number }>(sql`
    with lost as (
      update ${aiGenerations}
      set status = 'lost', error = 'lost', finished_at = ${now.toISOString()}::timestamptz,
        cost_micro_usd = coalesce(${aiGenerations.costMicroUsd}, ${WORST_CASE_MICRO_USD})
      where ${aiGenerations.status} = 'running'
        and ${aiGenerations.startedAt} < ${cutoff}::timestamptz ${ofOwner}
      returning owner_id
    ), per_owner as (
      select owner_id, count(*)::int as n from lost group by owner_id
    ), given_back as (
      update ${aiAccess} set used = greatest(${aiAccess.used} - per_owner.n, 0)
      from per_owner where ${aiAccess.ownerId} = per_owner.owner_id
      returning 1
    )
    select (select count(*) from lost)::int as lost
  `)
  return Number(rowsOf<{ lost: number }>(result).at(0)?.lost ?? 0)
}

const keptSince = (now: Date) =>
  new Date(now.getTime() - DRAFT_KEPT_DAYS * DAY_MS)

const columns = {
  id: aiGenerations.id,
  ownerId: aiGenerations.ownerId,
  status: aiGenerations.status,
  startedAt: aiGenerations.startedAt,
  finishedAt: aiGenerations.finishedAt,
}

/** One of the account's generations of the last 30 days; null for another's or an older one. */
export async function generationOf(
  db: ProjectsDb,
  id: string,
  ownerId: string,
  now: Date,
): Promise<GenerationRow | null> {
  const rows = await db
    .select(columns)
    .from(aiGenerations)
    .where(
      and(
        eq(aiGenerations.id, id),
        eq(aiGenerations.ownerId, ownerId),
        gte(aiGenerations.startedAt, keptSince(now)),
      ),
    )
  const row = rows.at(0)
  return row ? { ...row, status: statusOf(row.status) } : null
}

/** The account's generations of the last 30 days, newest first. */
export async function listGenerations(
  db: ProjectsDb,
  ownerId: string,
  now: Date,
): Promise<GenerationRow[]> {
  const rows = await db
    .select(columns)
    .from(aiGenerations)
    .where(
      and(
        eq(aiGenerations.ownerId, ownerId),
        gte(aiGenerations.startedAt, keptSince(now)),
      ),
    )
    .orderBy(desc(aiGenerations.startedAt), desc(aiGenerations.id))
    .limit(DRAFT_LIST_LIMIT)
  return rows.map((row) => ({ ...row, status: statusOf(row.status) }))
}

/** The names of the account's generation objects (each holds at most one answer). */
export async function generationKeysOf(
  db: ProjectsDb,
  ownerId: string,
): Promise<string[]> {
  const rows = await db
    .select({ key: aiGenerations.resultKey })
    .from(aiGenerations)
    .where(eq(aiGenerations.ownerId, ownerId))
  return rows.flatMap((row) => (row.key === null ? [] : [row.key]))
}
