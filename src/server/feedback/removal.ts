// An account's own messages go with it (`DELETE /api/feedback/mine`, closing an account; the
// privacy text promises it): every message the signed-in account sent, with its screenshot.
// The browser names the account in `x-owner-id`; when someone else is signed in, nothing is
// done. A message whose screenshot could not be deleted stays, and the answer is 503, so closing
// stops there and can be tried again (nothing is left behind half removed).
import { removeFeedbackOf } from './store'
import type { ImageStorage } from '#/server/images/storage'
import type { ProjectsDb } from '#/server/projects/store'

export interface FeedbackRemovalContext {
  /** Who the session says is asking; null: nobody. */
  userId: string | null
  db: ProjectsDb | null
  storage: ImageStorage | null
}

const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const refuse = (status: number, name: string) =>
  answer(status, { status: name })

export async function answerFeedbackRemoval(
  request: Request,
  context: FeedbackRemovalContext,
): Promise<Response> {
  if (request.method !== 'DELETE') return refuse(405, 'invalid')
  // Only the app's own pages ask: a session cookie alone is not enough.
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return refuse(403, 'forbidden')
  const { userId, db } = context
  if (userId === null || userId === '') return refuse(401, 'signed-out')
  if (request.headers.get('x-owner-id') !== userId)
    return refuse(409, 'other-user')
  if (db === null) return refuse(503, 'unavailable')
  try {
    const { removed, kept } = await removeFeedbackOf(
      db,
      context.storage,
      userId,
    )
    if (kept > 0) return refuse(503, 'unavailable')
    return answer(200, { status: 'ok', removed })
  } catch {
    // A failing database is "not now"; its message (hosts, queries) stays here.
    return refuse(503, 'unavailable')
  }
}
