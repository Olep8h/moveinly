// The funnel's events over HTTP (`/api/events`): POST notes the steps the signed-in account did on
// a visit (`{ ownerId, names }`, names of `EVENT_NAMES`, nothing else), in one request as it leaves:
// a beacon carries no header of ours, so the account it is for is in the body. DELETE removes all of
// the account's events (closing it; `x-owner-id`). When someone else is signed in, nothing is done.
// Only the app's own pages may ask.
import { z } from 'zod'
import { readUpTo } from '#/server/images/api'
import { EVENT_NAMES } from './names'
import { recordEvents, removeEventsOf } from './store'
import type { RateLimiter } from '#/server/products/guard'
import type { ProjectsDb } from '#/server/projects/store'

/** Every name there is, and the account's id, are under 600 bytes. */
export const MAX_EVENT_BODY_BYTES = 1024

export interface EventsContext {
  /** Who the session says is asking; null: nobody. */
  userId: string | null
  db: ProjectsDb | null
  /** `EVENTS_LIMITER`, or null where there is none (tests, local development). */
  limiter: RateLimiter | null
  now?: () => Date
}

/** The names and nothing else: no plan content ever rides along. */
const bodySchema = z.strictObject({
  ownerId: z.string().min(1).max(200),
  names: z.array(z.enum(EVENT_NAMES)).min(1).max(EVENT_NAMES.length),
})

const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const refuse = (status: number, name: string) =>
  answer(status, { status: name })

export async function answerEventRequest(
  request: Request,
  context: EventsContext,
): Promise<Response> {
  if (request.method !== 'POST' && request.method !== 'DELETE')
    return refuse(405, 'invalid')
  // Only the app's own pages write: a session cookie alone is not enough.
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return refuse(403, 'forbidden')
  const { userId, db } = context
  if (userId === null || userId === '') return refuse(401, 'signed-out')
  if (
    request.method === 'DELETE' &&
    request.headers.get('x-owner-id') !== userId
  )
    return refuse(409, 'other-user')
  // Closing an account is never held back; only the events are counted.
  if (request.method === 'POST' && !(await mayGoOn(context.limiter, userId)))
    return refuse(429, 'slow-down')
  if (db === null) return refuse(503, 'unavailable')
  try {
    if (request.method === 'DELETE')
      return answer(200, {
        status: 'ok',
        removed: await removeEventsOf(db, userId),
      })
    return await record(request, db, userId, context.now ?? (() => new Date()))
  } catch {
    // A failing database is "not now"; its message (hosts, queries) stays here.
    return refuse(503, 'unavailable')
  }
}

async function record(
  request: Request,
  db: ProjectsDb,
  userId: string,
  now: () => Date,
): Promise<Response> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_EVENT_BODY_BYTES)
    return refuse(413, 'too-large')
  const data = await readUpTo(request, MAX_EVENT_BODY_BYTES)
  if (data === null) return refuse(413, 'too-large')
  let json: unknown
  try {
    json = JSON.parse(new TextDecoder().decode(data))
  } catch {
    return refuse(400, 'invalid')
  }
  const body = bodySchema.safeParse(json)
  if (!body.success) return refuse(400, 'invalid')
  if (body.data.ownerId !== userId) return refuse(409, 'other-user')
  await recordEvents(db, userId, body.data.names, now())
  return answer(200, { status: 'ok' })
}

/** The limiter's word, by account. A limiter that is down lets the event through. */
async function mayGoOn(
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
