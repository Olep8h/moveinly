// The owner's log of attempts over HTTP, behind the same two locks as the other owner's pages (the
// door `admin/gate.ts`, then `forOwner`): the list (`GET /api/admin/ai-generations?owner=`) and a
// kept answer as the model gave it (`GET /api/admin/ai-generations/<id>/result`), read from the
// generation's object while it holds it (30 days), else "not found".
import { z } from 'zod'
import { forOwner } from '#/server/admin/api'
import {
  ATTEMPTS_LOG_LIMIT,
  keptResultKeyOf,
  listAttempts,
} from './attemptsLog'
import type { AdminContext } from '#/server/admin/api'
import type { GenerationStatus } from './limits'
import type { PlanDraftRuns } from './runs'
import type { AttemptRow } from './attemptsLog'

const NO_STORE = { 'cache-control': 'no-store' }
const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: NO_STORE })

const blank = (value: unknown) => (value === '' ? undefined : value)
const listQuerySchema = z.strictObject({
  owner: z.preprocess(blank, z.string().min(1).max(200).optional()),
})
const generationIdSchema = z.uuid()

/** One attempt as the owner's log shows it. */
export interface AdminAttempt {
  id: string
  ownerId: string | null
  email: string | null
  status: GenerationStatus
  costMicroUsd: number | null
  startedAt: string
  finishedAt: string | null
  rooms: number | null
  openings: number | null
  warnings: string[] | null
  /** Why it did not end in a draft, as a code; null when it did. */
  error: string | null
  resultKept: boolean
}

export const adminAttemptOf = (row: AttemptRow): AdminAttempt => ({
  ...row,
  startedAt: row.startedAt.toISOString(),
  finishedAt: row.finishedAt === null ? null : row.finishedAt.toISOString(),
})

const nowOf = (context: AdminContext) => (context.now ?? (() => new Date()))()

/** `GET /api/admin/ai-generations?owner=<account id>`: newest first, at most `ATTEMPTS_LOG_LIMIT`. */
export function answerAttemptList(
  request: Request,
  context: AdminContext,
): Promise<Response> {
  return forOwner(context, async (db) => {
    const query = listQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    )
    if (!query.success) return answer(400, { status: 'invalid' })
    const rows = await listAttempts(
      db,
      { ownerId: query.data.owner },
      nowOf(context),
    )
    return answer(200, {
      status: 'ok',
      attempts: rows.map(adminAttemptOf),
      limit: ATTEMPTS_LOG_LIMIT,
    })
  })
}

/**
 * `GET /api/admin/ai-generations/<id>/result`: the model's answer, as JSON, while its object keeps
 * it; "not found" for an unknown id, one that is not `done`, or one past 30 days.
 */
export function answerAttemptResult(
  id: string,
  context: AdminContext,
  runs: PlanDraftRuns | null,
): Promise<Response> {
  return forOwner(context, async (db) => {
    if (!generationIdSchema.safeParse(id).success)
      return answer(404, { status: 'not-found' })
    const key = await keptResultKeyOf(db, id, nowOf(context))
    if (key === null) return answer(404, { status: 'not-found' })
    if (runs === null) return answer(503, { status: 'unavailable' })
    const status = await runs.status(key)
    if (status.state !== 'done') return answer(404, { status: 'not-found' })
    return new Response(JSON.stringify(status.draft, null, 2), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'private, no-store',
        'x-content-type-options': 'nosniff',
      },
    })
  })
}
