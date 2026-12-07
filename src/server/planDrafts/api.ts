// "Plan from a picture" over HTTP for the browser (S4): `POST /api/plan-drafts` starts a
// generation, `GET /api/plan-drafts/<id>` follows it (the browser asks every 1.5 s) and fetches
// the answer, `GET /api/plan-drafts` lists the account's generations of the last 30 days (so a
// closed tab loses nothing) and says whether the feature is on. The Worker does the cheap checks;
// the tiles go to the generation's object as a stream, unread (`runs.ts`).
import { z } from 'zod'
import { AI_MONTHLY_CAP_MICRO_USD } from '#/server/aiAccess/limits'
import { accessOf, aiSpendThisMonth } from '#/server/aiAccess/store'
import { WORST_CASE_MICRO_USD } from './cost'
import {
  generationOf,
  listGenerations,
  sweepStaleGenerations,
} from './generations'
import { MAX_DRAFT_BODY_BYTES } from './limits'
import type { AiAccessRow } from '#/server/aiAccess/store'
import type { RateLimiter } from '#/server/products/guard'
import type { ProjectsDb } from '#/server/projects/store'
import type { GenerationRow, GenerationStatus } from './generations'
import type { PlanDraftRuns } from './runs'

export interface PlanDraftsContext {
  /** Who the session says is asking (a confirmed account); null: nobody. */
  userId: string | null
  db: ProjectsDb | null
  /** The switch (`PLAN_DRAFTS` is `on`) and a key: without both, nothing starts. */
  enabled: boolean
  runs: PlanDraftRuns | null
  /** `PLAN_DRAFTS_LIMITER` (6 starts a minute per account), or null where there is none. */
  limiter?: RateLimiter | null
  newId?: () => string
  now?: () => Date
}

const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const refuse = (status: number, name: string) =>
  answer(status, { status: name })

/** What the list says of a generation's state. */
const listStateOf = (status: GenerationStatus) =>
  status === 'running' ? 'running' : status === 'done' ? 'done' : 'failed'

const attemptsLeftOf = (access: AiAccessRow | null) =>
  access?.status === 'approved' ? Math.max(access.granted - access.used, 0) : 0

/** `id`: the generation asked about (`/api/plan-drafts/<id>`), else the collection. */
export async function answerPlanDraftsRequest(
  request: Request,
  context: PlanDraftsContext,
  id?: string,
): Promise<Response> {
  const { method } = request
  if (method !== 'GET' && (method !== 'POST' || id !== undefined))
    return refuse(405, 'invalid')
  // Only the app's own pages start a generation: a session cookie alone is not enough.
  if (
    method === 'POST' &&
    request.headers.get('origin') !== new URL(request.url).origin
  )
    return refuse(403, 'forbidden')
  const { userId } = context
  if (userId === null || userId === '') return refuse(401, 'signed-out')
  if (request.headers.get('x-owner-id') !== userId)
    return refuse(409, 'other-user')
  if (method === 'POST' && !(await mayStart(context.limiter ?? null, userId)))
    return refuse(429, 'slow-down')
  const now = (context.now ?? (() => new Date()))()
  try {
    if (id !== undefined) return await one(context, userId, id, now)
    if (method === 'GET') return await list(context, userId, now)
    return await start(request, context, userId, now)
  } catch {
    // A failing database or object is "not now"; its message stays here.
    return refuse(503, 'unavailable')
  }
}

/** A limiter that fails lets the start through, as the other limiters do. */
async function mayStart(
  limiter: RateLimiter | null,
  userId: string,
): Promise<boolean> {
  if (limiter === null) return true
  try {
    return (await limiter.limit({ key: userId })).success
  } catch {
    return true
  }
}

async function list(context: PlanDraftsContext, ownerId: string, now: Date) {
  // Off (production until the owner says): nothing is read; the browser shows no entry.
  if (!context.enabled || context.db === null)
    return answer(200, { enabled: false, drafts: [] })
  await sweepStaleGenerations(context.db, now, ownerId)
  const rows = await listGenerations(context.db, ownerId, now)
  return answer(200, {
    enabled: true,
    drafts: rows.map((row) => ({
      id: row.id,
      state: listStateOf(row.status),
      startedAt: row.startedAt.toISOString(),
    })),
  })
}

async function start(
  request: Request,
  context: PlanDraftsContext,
  ownerId: string,
  now: Date,
) {
  const { db, runs } = context
  if (!context.enabled || db === null || runs === null)
    return refuse(503, 'unavailable')
  if (Number(request.headers.get('content-length') ?? 0) > MAX_DRAFT_BODY_BYTES)
    return refuse(413, 'too-large')
  await sweepStaleGenerations(db, now, ownerId)
  const access = await accessOf(db, ownerId)
  if (access === null || access.status !== 'approved')
    return refuse(403, 'no-access')
  if (access.used >= access.granted) return refuse(403, 'no-attempts')
  // Our own monthly cap, with room for the worst this call could cost: nothing is counted.
  if (
    (await aiSpendThisMonth(db, now)) >
    AI_MONTHLY_CAP_MICRO_USD - WORST_CASE_MICRO_USD
  )
    return refuse(503, 'unavailable')
  const id = (context.newId ?? (() => crypto.randomUUID()))()
  const response = await runs.start(id, request)
  return new Response(response.body, {
    status: response.status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
  })
}

const idSchema = z.uuid()

async function one(
  context: PlanDraftsContext,
  ownerId: string,
  id: string,
  now: Date,
) {
  const { db, runs } = context
  if (db === null) return refuse(503, 'unavailable')
  if (!idSchema.safeParse(id).success) return refuse(404, 'not-found')
  await sweepStaleGenerations(db, now, ownerId)
  const row = await generationOf(db, id, ownerId, now)
  if (row === null) return refuse(404, 'not-found')
  const attemptsLeft = attemptsLeftOf(await accessOf(db, ownerId))
  return answerFor(row, runs, attemptsLeft)
}

async function answerFor(
  row: GenerationRow,
  runs: PlanDraftRuns | null,
  attemptsLeft: number,
): Promise<Response> {
  const failed = (counted: boolean) =>
    answer(200, {
      state: 'failed',
      reason: counted ? 'failed' : 'unavailable',
      counted,
      attemptsLeft,
    })
  if (row.status === 'failed') return failed(true)
  if (row.status === 'refunded' || row.status === 'lost') return failed(false)
  const status = runs === null ? null : await runs.status(row.id)
  // The object finished a moment before its row did: its own word counts.
  if (status?.state === 'done')
    return answer(200, { state: 'done', draft: status.draft, attemptsLeft })
  if (status?.state === 'failed') return failed(status.counted)
  if (row.status === 'done') return refuse(404, 'not-found')
  return answer(200, {
    state: 'running',
    phase: status?.state === 'running' ? status.phase : 'waiting',
    rooms: status?.state === 'running' ? status.rooms : 0,
    openings: status?.state === 'running' ? status.openings : 0,
    startedAt: row.startedAt.toISOString(),
  })
}
