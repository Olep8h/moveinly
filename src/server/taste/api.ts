// The taste profile of a signed-in user over HTTP (`/api/taste`): read it, store new answers,
// delete it. The browser names the account it works for in `x-owner-id`; when someone else is
// signed in, nothing is done. The profile is worked out here from the answers, never taken from the body.
import { z } from 'zod'
import { checkAnswers } from '#/domain'
import { readUpTo } from '#/server/images/api'
import { getTaste, removeTaste, saveTaste } from './store'
import type { ProjectsDb } from '#/server/projects/store'

/** Eight rounds of at most two photo ids are well under a kilobyte. */
export const MAX_TASTE_BODY_BYTES = 10_000

const bodySchema = z.strictObject({ answers: z.unknown() })

const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, {
    status,
    headers: { 'cache-control': 'no-store' },
  })
const refuse = (status: number, name: string) =>
  answer(status, { status: name })

export async function answerTasteRequest(
  request: Request,
  context: { userId: string | null; db: ProjectsDb | null },
): Promise<Response> {
  const { userId, db } = context
  if (userId === null || userId === '') return refuse(401, 'signed-out')
  if (request.headers.get('x-owner-id') !== userId)
    return refuse(409, 'other-user')
  if (db === null) return refuse(503, 'unavailable')
  const isWrite = request.method === 'PUT' || request.method === 'DELETE'
  // Only the app's own pages write: a session cookie alone is not enough.
  if (isWrite && request.headers.get('origin') !== new URL(request.url).origin)
    return refuse(403, 'forbidden')
  try {
    if (request.method === 'GET')
      return answer(200, { status: 'ok', taste: await getTaste(db, userId) })
    if (request.method === 'PUT') return await save(request, db, userId)
    if (request.method === 'DELETE') {
      await removeTaste(db, userId)
      return answer(200, { status: 'ok' })
    }
    return refuse(405, 'invalid')
  } catch {
    // A failing database is "not now"; its message (hosts, queries) stays here.
    return refuse(503, 'unavailable')
  }
}

async function save(
  request: Request,
  db: ProjectsDb,
  userId: string,
): Promise<Response> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_TASTE_BODY_BYTES)
    return refuse(413, 'too-large')
  const data = await readUpTo(request, MAX_TASTE_BODY_BYTES)
  if (data === null) return refuse(413, 'too-large')
  let json: unknown
  try {
    json = JSON.parse(new TextDecoder().decode(data))
  } catch {
    return refuse(400, 'invalid')
  }
  const body = bodySchema.safeParse(json)
  const answers = body.success ? checkAnswers(body.data.answers) : null
  if (answers === null) return refuse(400, 'invalid')
  return answer(200, {
    status: 'ok',
    taste: await saveTaste(db, userId, answers),
  })
}
