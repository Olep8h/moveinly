// The editor's tour was seen, and the two flags of the "Getting started" list that cannot be read from an account's plans
// (`account_settings`): the person hid the list, and chose something from the catalogue (a product
// does not say where it came from). Each is only ever turned on. Over HTTP:
// `/api/account/getting-started` reads them and turns one on, like `/api/catalogue/market`.
// Design: docs/superpowers/specs/2026-11-30-projects-under-account-design.md
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { accountSettings } from '#/db/schema'
import { readUpTo } from '#/server/images/api'
import type { ProjectsDb } from '#/server/projects/store'

/** All three flags at once are under 70 bytes. */
export const MAX_GETTING_STARTED_BODY_BYTES = 100

export interface GettingStartedFlags {
  dismissed: boolean
  choseFromCatalogue: boolean
  /** The editor's first-run tour was seen, or skipped. */
  tourSeen: boolean
}

/** The flags a request turns on: at least one. */
const bodySchema = z
  .strictObject({
    dismissed: z.literal(true).optional(),
    choseFromCatalogue: z.literal(true).optional(),
    tourSeen: z.literal(true).optional(),
  })
  .refine(
    (body) =>
      body.dismissed ?? body.choseFromCatalogue ?? body.tourSeen ?? false,
  )

export async function getGettingStarted(
  db: ProjectsDb,
  ownerId: string,
): Promise<GettingStartedFlags> {
  const rows = await db
    .select({
      dismissed: accountSettings.gettingStartedDismissed,
      choseFromCatalogue: accountSettings.choseFromCatalogue,
      tourSeen: accountSettings.editorTourSeen,
    })
    .from(accountSettings)
    .where(eq(accountSettings.ownerId, ownerId))
  const row = rows.at(0)
  return {
    dismissed: row?.dismissed ?? false,
    choseFromCatalogue: row?.choseFromCatalogue ?? false,
    tourSeen: row?.tourSeen ?? false,
  }
}

/** Turns on the flags given; the other columns of the row (the market) stay as they are. */
export async function setGettingStarted(
  db: ProjectsDb,
  ownerId: string,
  flags: { dismissed?: true; choseFromCatalogue?: true; tourSeen?: true },
  now: Date,
): Promise<void> {
  const set = {
    ...(flags.dismissed ? { gettingStartedDismissed: true } : {}),
    ...(flags.choseFromCatalogue ? { choseFromCatalogue: true } : {}),
    ...(flags.tourSeen ? { editorTourSeen: true } : {}),
    updatedAt: now,
  }
  await db
    .insert(accountSettings)
    .values({ ownerId, ...set })
    .onConflictDoUpdate({ target: accountSettings.ownerId, set })
}

const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const refuse = (status: number, name: string) =>
  answer(status, { status: name })

export async function answerGettingStartedRequest(
  request: Request,
  context: { userId: string | null; db: ProjectsDb | null },
): Promise<Response> {
  const { userId, db } = context
  if (userId === null || userId === '') return refuse(401, 'signed-out')
  if (request.headers.get('x-owner-id') !== userId)
    return refuse(409, 'other-user')
  if (db === null) return refuse(503, 'unavailable')
  // Only the app's own pages write: a session cookie alone is not enough.
  if (
    request.method !== 'GET' &&
    request.headers.get('origin') !== new URL(request.url).origin
  )
    return refuse(403, 'forbidden')
  try {
    if (request.method === 'GET')
      return answer(200, {
        status: 'ok',
        ...(await getGettingStarted(db, userId)),
      })
    if (request.method !== 'PUT') return refuse(405, 'invalid')
    if (
      Number(request.headers.get('content-length') ?? 0) >
      MAX_GETTING_STARTED_BODY_BYTES
    )
      return refuse(413, 'too-large')
    const data = await readUpTo(request, MAX_GETTING_STARTED_BODY_BYTES)
    if (data === null) return refuse(413, 'too-large')
    let json: unknown
    try {
      json = JSON.parse(new TextDecoder().decode(data))
    } catch {
      return refuse(400, 'invalid')
    }
    const body = bodySchema.safeParse(json)
    if (!body.success) return refuse(400, 'invalid')
    await setGettingStarted(db, userId, body.data, new Date())
    return answer(200, {
      status: 'ok',
      ...(await getGettingStarted(db, userId)),
    })
  } catch {
    // A failing database is "not now"; its message (hosts, queries) stays here.
    return refuse(503, 'unavailable')
  }
}
