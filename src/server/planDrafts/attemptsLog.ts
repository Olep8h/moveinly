// The owner's log of attempts at "Plan from a picture" (`/admin/ai-requests`, "Attempts"): every
// generation, newest first, with the account's address while the account exists, and whether its
// answer is still kept in its object (a `done` one, for 30 days), and why one that did not end in a
// draft did not (its `error` code). Plain reads of `ai_generations`.
import { and, desc, eq, gte } from 'drizzle-orm'
import { aiAccess, aiGenerations } from '#/db/schema'
import { REMOVED_OWNER } from '#/server/aiAccess/store'
import { DAY_MS, DRAFT_KEPT_DAYS, GENERATION_STATUSES } from './limits'
import type { ProjectsDb } from '#/server/projects/store'
import type { GenerationStatus } from './limits'

/** The log shows this many attempts; the page says so when it is full. */
export const ATTEMPTS_LOG_LIMIT = 100

export interface AttemptRow {
  id: string
  /** Null once the account was closed (the row is kept as anonymous spend). */
  ownerId: string | null
  /** The account's address while its access row exists. */
  email: string | null
  status: GenerationStatus
  costMicroUsd: number | null
  startedAt: Date
  finishedAt: Date | null
  rooms: number | null
  openings: number | null
  warnings: string[] | null
  /** Why it did not end in a draft, as a code (`shownErrorOf`); null when it did, or still runs. */
  error: string | null
  /** Its answer can still be read from its object. */
  resultKept: boolean
}

/**
 * What a stored `error` may look like to be shown: a short code of lower-case letters, digits,
 * `-` and `_` (`refusal`, `max-tokens`, `stream-overloaded_error`, `stop-pause_turn`, `http-418`).
 */
const ERROR_CODE = /^[a-z0-9][a-z0-9_-]{0,63}$/

/** Shown in place of a stored `error` that is not a code. */
export const OTHER_ERROR = 'other'

/**
 * The code the log shows for a stored `error`. Every writer stores a code (`generate.ts`,
 * `outcome.ts`, `runObject.ts`, the sweep's `lost`), but two of them carry a word the model API
 * sent (an error event's type, a stop reason): anything that is not a code is shown as `other`,
 * so no text from outside reaches the page as it came.
 */
export function shownErrorOf(stored: string | null): string | null {
  if (stored === null) return null
  return ERROR_CODE.test(stored) ? stored : OTHER_ERROR
}

const statusOf = (value: string): GenerationStatus =>
  GENERATION_STATUSES.find((status) => status === value) ?? 'failed'

const keptSince = (now: Date) =>
  new Date(now.getTime() - DRAFT_KEPT_DAYS * DAY_MS)

/** Whether a done generation's answer is still in its object (by its start, as the person's own list). */
const isKept = (
  row: { status: string; resultKey: string | null; startedAt: Date },
  now: Date,
) =>
  row.status === 'done' &&
  row.resultKey !== null &&
  row.startedAt.getTime() >= keptSince(now).getTime()

/** The attempts, newest first, at most `ATTEMPTS_LOG_LIMIT`; of one account when `ownerId` is given. */
export async function listAttempts(
  db: ProjectsDb,
  filter: { ownerId?: string },
  now: Date,
): Promise<AttemptRow[]> {
  const rows = await db
    .select({
      id: aiGenerations.id,
      ownerId: aiGenerations.ownerId,
      email: aiAccess.email,
      status: aiGenerations.status,
      costMicroUsd: aiGenerations.costMicroUsd,
      resultKey: aiGenerations.resultKey,
      startedAt: aiGenerations.startedAt,
      finishedAt: aiGenerations.finishedAt,
      rooms: aiGenerations.rooms,
      openings: aiGenerations.openings,
      warnings: aiGenerations.warnings,
      error: aiGenerations.error,
    })
    .from(aiGenerations)
    .leftJoin(aiAccess, eq(aiAccess.ownerId, aiGenerations.ownerId))
    .where(
      filter.ownerId === undefined
        ? undefined
        : eq(aiGenerations.ownerId, filter.ownerId),
    )
    .orderBy(desc(aiGenerations.startedAt), desc(aiGenerations.id))
    .limit(ATTEMPTS_LOG_LIMIT)
  return rows.map(({ resultKey, ...row }) => ({
    ...row,
    ownerId: row.ownerId === REMOVED_OWNER ? null : row.ownerId,
    status: statusOf(row.status),
    error: shownErrorOf(row.error),
    resultKept: isKept({ ...row, resultKey }, now),
  }))
}

/** The object holding a generation's answer while it is kept; null otherwise. */
export async function keptResultKeyOf(
  db: ProjectsDb,
  id: string,
  now: Date,
): Promise<string | null> {
  const rows = await db
    .select({ resultKey: aiGenerations.resultKey })
    .from(aiGenerations)
    .where(
      and(
        eq(aiGenerations.id, id),
        eq(aiGenerations.status, 'done'),
        gte(aiGenerations.startedAt, keptSince(now)),
      ),
    )
  return rows.at(0)?.resultKey ?? null
}
