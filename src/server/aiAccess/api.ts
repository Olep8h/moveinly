// An account's own access to "Plan from a picture (beta)" over HTTP (`/api/ai-access`): GET its
// state (with `?export=1` the whole record and attempts, for "Download my data"), POST a request
// (`{ note? }`; the address comes from the session, never from the browser), DELETE its request
// and generations (closing the account; the generations' objects forget their answers first).
// The browser names the account it works for in `x-owner-id`; only the app's own pages may write.
import { z } from 'zod'
import { readUpTo } from '#/server/images/api'
import { MAX_NOTE_LENGTH } from './limits'
import { accessOf, attemptsOf, removeAiAccessOf, requestAccess } from './store'
import type { SessionUser } from '#/server/auth'
import type { ProjectsDb } from '#/server/projects/store'
import type { AiAccessStatus } from './limits'
import type { AiAccessRow } from './store'

/** A note of 500 characters is at most 3000 bytes of escaped JSON; anything much larger is not a request. */
export const MAX_AI_ACCESS_BODY_BYTES = 4096

export interface AiAccessContext {
  /** Who the session says is asking, with the address it names; null: nobody. */
  user: SessionUser | null
  db: ProjectsDb | null
  /** Tells the owner about a new request (`notifyAiRequest`); run after the answer. */
  notify: (access: AiAccessRow) => Promise<void>
  waitUntil: (promise: Promise<unknown>) => void
  /**
   * Asks each of the account's generation objects to forget its answer (`forgetDraftsOf`, S2)
   * before the rows naming them go; rejects when one cannot be told, and nothing is removed.
   */
  forgetDrafts?: (db: ProjectsDb, ownerId: string) => Promise<unknown>
  now?: () => Date
}

/** What the account sees of its own access: never the address or the note back. */
export interface AiAccessView {
  state: AiAccessStatus
  granted: number
  used: number
  requestedAt: string
}

export const aiAccessViewOf = (row: AiAccessRow): AiAccessView => ({
  state: row.status,
  granted: row.granted,
  used: row.used,
  requestedAt: row.requestedAt.toISOString(),
})

/** The note, trimmed; empty is none. Nothing else rides along (an address least of all). */
const bodySchema = z.strictObject({
  note: z
    .string()
    .trim()
    .max(MAX_NOTE_LENGTH)
    .transform((note) => (note === '' ? null : note))
    .optional(),
})

const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const refuse = (status: number, name: string) =>
  answer(status, { status: name })

export async function answerAiAccessRequest(
  request: Request,
  context: AiAccessContext,
): Promise<Response> {
  const { method } = request
  if (method !== 'GET' && method !== 'POST' && method !== 'DELETE')
    return refuse(405, 'invalid')
  // Only the app's own pages write: a session cookie alone is not enough.
  if (
    method !== 'GET' &&
    request.headers.get('origin') !== new URL(request.url).origin
  )
    return refuse(403, 'forbidden')
  const { user, db } = context
  if (user === null || user.id === '') return refuse(401, 'signed-out')
  if (request.headers.get('x-owner-id') !== user.id)
    return refuse(409, 'other-user')
  if (db === null) return refuse(503, 'unavailable')
  try {
    if (method === 'GET' && new URL(request.url).searchParams.has('export'))
      return answer(200, { status: 'ok', record: await recordOf(db, user.id) })
    if (method === 'GET') {
      const row = await accessOf(db, user.id)
      return answer(200, {
        status: 'ok',
        access: row === null ? null : aiAccessViewOf(row),
      })
    }
    if (method === 'DELETE') {
      await context.forgetDrafts?.(db, user.id)
      return answer(200, {
        status: 'ok',
        removed: await removeAiAccessOf(db, user.id),
      })
    }
    return await ask(request, { ...context, db }, user)
  } catch {
    // A failing database is "not now"; its message (hosts, queries) stays here.
    return refuse(503, 'unavailable')
  }
}

/**
 * Everything the account's access holds, for "Download my data": the request with its address and
 * note, the decision, and the attempts (no pictures, no answers, no costs).
 */
async function recordOf(db: ProjectsDb, ownerId: string) {
  const row = await accessOf(db, ownerId)
  if (row === null) return null
  const attempts = await attemptsOf(db, ownerId)
  return {
    email: row.email,
    note: row.note,
    state: row.status,
    granted: row.granted,
    used: row.used,
    requestedAt: row.requestedAt.toISOString(),
    decidedAt: row.decidedAt?.toISOString() ?? null,
    attempts: attempts.map((attempt) => ({
      status: attempt.status,
      model: attempt.model,
      startedAt: attempt.startedAt.toISOString(),
      finishedAt: attempt.finishedAt?.toISOString() ?? null,
    })),
  }
}

async function ask(
  request: Request,
  context: AiAccessContext & { db: ProjectsDb },
  user: SessionUser,
): Promise<Response> {
  const json = await readJson(request, MAX_AI_ACCESS_BODY_BYTES)
  if (json.kind === 'too-large') return refuse(413, 'too-large')
  if (json.kind === 'invalid') return refuse(400, 'invalid')
  const body = bodySchema.safeParse(json.kind === 'empty' ? {} : json.value)
  if (!body.success) return refuse(400, 'invalid')
  // The owner must be able to tell who asks; the service names a confirmed account's address.
  if (user.email === null) return refuse(409, 'no-email')
  const { access, isNew } = await requestAccess(
    context.db,
    { ownerId: user.id, email: user.email, note: body.data.note ?? null },
    (context.now ?? (() => new Date()))(),
  )
  // Only a new request is told, after the answer; a failed mail never fails the request.
  if (isNew) context.waitUntil(context.notify(access))
  return answer(200, { status: 'ok', access: aiAccessViewOf(access) })
}

export type JsonBody =
  | { kind: 'json'; value: unknown }
  | { kind: 'empty' }
  | { kind: 'invalid' }
  | { kind: 'too-large' }

/** A JSON body of at most `limit` bytes, read piece by piece so no more than that is ever held. */
export async function readJson(
  request: Request,
  limit: number,
): Promise<JsonBody> {
  if (Number(request.headers.get('content-length') ?? 0) > limit)
    return { kind: 'too-large' }
  const data = await readUpTo(request, limit)
  if (data === null) return { kind: 'too-large' }
  const text = new TextDecoder().decode(data)
  if (text.trim() === '') return { kind: 'empty' }
  try {
    return { kind: 'json', value: JSON.parse(text) as unknown }
  } catch {
    return { kind: 'invalid' }
  }
}
