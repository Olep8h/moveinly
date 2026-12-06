// The owner's side of "Plan from a picture (beta)" access over HTTP, behind the same two locks as
// the feedback list (the door `admin/gate.ts`, then `forOwner`): the requests with the month's
// spend and the attempts left (`GET /api/admin/ai-requests?state=`), and a decision on one
// account (`POST /api/admin/ai-requests/<owner id>/<approve|reject|add|revoke>`).
import { z } from 'zod'
import { forOwner } from '#/server/admin/api'
import { readJson } from './api'
import {
  AI_MONTHLY_CAP_USD,
  MAX_ATTEMPTS_PER_ACTION,
} from './limits'
import {
  AI_LIST_LIMIT,
  aiSpendThisMonth,
  attemptsLeft,
  decideAccess,
  listAiAccess,
} from './store'
import type { AdminContext } from '#/server/admin/api'
import type { AiAccessStatus } from './limits'
import type { AiAccessRow, AiDecision } from './store'

/** `{ "count": 50 }`: anything much larger is not a decision. */
const MAX_ACTION_BODY_BYTES = 256

export const AI_REQUEST_FILTERS = ['waiting', 'approved', 'all'] as const
export const AI_REQUEST_ACTIONS = ['approve', 'reject', 'add', 'revoke'] as const
export type AiRequestAction = (typeof AI_REQUEST_ACTIONS)[number]

const blank = (value: unknown) => (value === '' ? undefined : value)
const listQuerySchema = z.strictObject({
  state: z.preprocess(blank, z.enum(AI_REQUEST_FILTERS).default('waiting')),
})
const ownerIdSchema = z.string().min(1).max(200)
const countSchema = z.strictObject({
  count: z.int().min(1).max(MAX_ATTEMPTS_PER_ACTION),
})
/** Reject and revoke take no number: an empty body, or `{}`. */
const noCountSchema = z.strictObject({})

/** One account as the owner's list shows it. */
export interface AdminAiRequest {
  ownerId: string
  email: string
  note: string | null
  state: AiAccessStatus
  granted: number
  used: number
  requestedAt: string
  decidedAt: string | null
}

export const adminAiRequestOf = (row: AiAccessRow): AdminAiRequest => ({
  ownerId: row.ownerId,
  email: row.email,
  note: row.note,
  state: row.status,
  granted: row.granted,
  used: row.used,
  requestedAt: row.requestedAt.toISOString(),
  decidedAt: row.decidedAt === null ? null : row.decidedAt.toISOString(),
})

const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

/** `GET /api/admin/ai-requests?state=waiting|approved|all` (waiting by default). */
export function answerAiRequestList(
  request: Request,
  context: AdminContext,
): Promise<Response> {
  return forOwner(context, async (db) => {
    const query = listQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    )
    if (!query.success) return answer(400, { status: 'invalid' })
    const now = (context.now ?? (() => new Date()))()
    const [rows, spent, left] = await Promise.all([
      listAiAccess(db, query.data.state),
      aiSpendThisMonth(db, now),
      attemptsLeft(db),
    ])
    return answer(200, {
      status: 'ok',
      requests: rows.map(adminAiRequestOf),
      limit: AI_LIST_LIMIT,
      spend: { microUsd: spent, capUsd: AI_MONTHLY_CAP_USD },
      attemptsLeft: left,
    })
  })
}

/** `POST /api/admin/ai-requests/<owner id>/<action>`: from the app's own page only. */
export function answerAiRequestAction(
  request: Request,
  ownerId: string,
  action: string,
  context: AdminContext,
): Promise<Response> {
  return forOwner(context, async (db) => {
    if (request.headers.get('origin') !== new URL(request.url).origin)
      return answer(403, { status: 'forbidden' })
    const kind = z.enum(AI_REQUEST_ACTIONS).safeParse(action)
    if (!kind.success || !ownerIdSchema.safeParse(ownerId).success)
      return answer(400, { status: 'invalid' })
    const json = await readJson(request, MAX_ACTION_BODY_BYTES)
    if (json.kind === 'too-large') return answer(413, { status: 'too-large' })
    if (json.kind === 'invalid') return answer(400, { status: 'invalid' })
    const decision = decisionOf(
      kind.data,
      json.kind === 'json' ? json.value : null,
    )
    if (decision === null) return answer(400, { status: 'invalid' })
    const result = await decideAccess(
      db,
      ownerId,
      decision,
      (context.now ?? (() => new Date()))(),
    )
    if (result.result === 'not-found')
      return answer(404, { status: 'not-found' })
    return answer(result.result === 'ok' ? 200 : 409, {
      status: result.result,
      request: adminAiRequestOf(result.access),
    })
  })
}

/** The decision a body asks for; null when the body does not fit the action. */
function decisionOf(action: AiRequestAction, body: unknown): AiDecision | null {
  if (action === 'approve' || action === 'add') {
    const parsed = countSchema.safeParse(body)
    return parsed.success ? { kind: action, count: parsed.data.count } : null
  }
  if (body !== null && !noCountSchema.safeParse(body).success) return null
  return { kind: action }
}
