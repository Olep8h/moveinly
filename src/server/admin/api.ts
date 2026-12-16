// The owner's pages over HTTP (`/api/admin/*`): the feedback list, "done", a message's screenshot,
// the weekly funnel and the removal of one account's events. Only the owner (`isOwner`) gets an answer; to anyone else, signed out
// included, every request is "not found". The Worker's entry answers such a request before it
// gets here, exactly as it answers a path that does not exist (`gate.ts`); the check here is the
// second lock, for a path the entry's matching might not have recognised.
import { z } from 'zod'
import { guestFunnel } from '#/server/events/guestStore'
import { removeEventsOf, weeklyFunnel } from '#/server/events/store'
import { readUpTo } from '#/server/images/api'
import { FEEDBACK_TOPICS } from '#/server/feedback/schema'
import {
  FEEDBACK_LIST_LIMIT,
  listFeedback,
  markFeedbackDone,
} from '#/server/feedback/store'
import { feedback } from '#/db/schema'
import { eq } from 'drizzle-orm'
import { notCountedIds } from '#/server/events/notCounted'
import { isOwner } from './owner'
import type { ImageStorage } from '#/server/images/storage'
import type { ProjectsDb } from '#/server/projects/store'
import type { FeedbackRow } from '#/server/feedback/store'
import type { GuestCounter } from '#/server/events/guestCounts'
import type { GuestWeekCount } from '#/server/events/guestStore'
import type { FunnelWeek } from '#/server/events/store'

/** The funnel shows this many ISO weeks, the current one included. */
export const FUNNEL_WEEKS = 12

export interface AdminContext {
  /** Who the session says is asking; null: nobody. */
  userId: string | null
  /** The Worker secret `OWNER_USER_IDS`. */
  ownerIds: string | undefined
  /** The Worker secret `FUNNEL_EXCLUDED_IDS`: the owner's test accounts, not counted in the funnel. */
  funnelExcludedIds?: string
  db: ProjectsDb | null
  storage: ImageStorage | null
  /** The counter of visits without an account; null where there is none. */
  guestCounter?: GuestCounter | null
  now?: () => Date
}

const NO_STORE = { 'cache-control': 'no-store' }

/** What anyone but the owner gets: nothing that says there is something here. */
export const notFound = () =>
  new Response('Not Found', {
    status: 404,
    headers: { ...NO_STORE, 'content-type': 'text/plain; charset=utf-8' },
  })

const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: NO_STORE })

/** A filter as the address carries it; an empty value is no filter. */
const blank = (value: unknown) => (value === '' ? undefined : value)
export const feedbackQuerySchema = z.strictObject({
  topic: z.preprocess(blank, z.enum(FEEDBACK_TOPICS).optional()),
  country: z.preprocess(
    blank,
    z
      .string()
      .regex(/^[A-Za-z]{2}$/)
      .transform((code) => code.toUpperCase())
      .optional(),
  ),
  state: z.preprocess(blank, z.enum(['new', 'done', 'all']).default('new')),
})

export const feedbackIdSchema = z.uuid()

/** One message as the list shows it: everything sent with it, the screenshot only as "there is one". */
export interface AdminFeedback {
  id: string
  createdAt: string
  topic: FeedbackRow['topic']
  country: string | null
  shops: string | null
  message: string
  replyEmail: string | null
  /** A guest's message has no account. */
  fromAccount: boolean
  page: string
  locale: string
  viewportW: number
  viewportH: number
  dpr: number
  build: string
  hasScreenshot: boolean
  doneAt: string | null
}

export function adminFeedbackOf(row: FeedbackRow): AdminFeedback {
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    topic: row.topic,
    country: row.country,
    shops: row.shops,
    message: row.message,
    replyEmail: row.replyEmail,
    fromAccount: row.ownerId !== null,
    page: row.page,
    locale: row.locale,
    viewportW: row.viewportW,
    viewportH: row.viewportH,
    dpr: row.dpr,
    build: row.build,
    hasScreenshot: row.screenshotKey !== null,
    doneAt: row.doneAt === null ? null : row.doneAt.toISOString(),
  }
}

/** Runs `work` for the owner only; a failing database or storage is "not now", its message stays here. */
export async function forOwner(
  context: AdminContext,
  work: (db: ProjectsDb) => Promise<Response>,
): Promise<Response> {
  if (!isOwner(context.userId, context.ownerIds)) return notFound()
  if (context.db === null) return answer(503, { status: 'unavailable' })
  try {
    return await work(context.db)
  } catch {
    return answer(503, { status: 'unavailable' })
  }
}

/** `GET /api/admin/feedback?topic=&country=&state=`: newest first, at most `FEEDBACK_LIST_LIMIT`. */
export function answerFeedbackList(
  request: Request,
  context: AdminContext,
): Promise<Response> {
  return forOwner(context, async (db) => {
    const query = feedbackQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    )
    if (!query.success) return answer(400, { status: 'invalid' })
    const rows = await listFeedback(db, query.data)
    return answer(200, {
      status: 'ok',
      feedback: rows.map(adminFeedbackOf),
      // The list stops here: the page says so when it is full.
      limit: FEEDBACK_LIST_LIMIT,
    })
  })
}

/** `POST /api/admin/feedback/<id>/done`: from the app's own page only. Done a second time keeps the first date. */
export function answerFeedbackDone(
  request: Request,
  id: string,
  context: AdminContext,
): Promise<Response> {
  return forOwner(context, async (db) => {
    if (request.headers.get('origin') !== new URL(request.url).origin)
      return answer(403, { status: 'forbidden' })
    if (!feedbackIdSchema.safeParse(id).success)
      return answer(400, { status: 'invalid' })
    if (!(await markFeedbackDone(db, id)))
      return answer(404, { status: 'not-found' })
    return answer(200, { status: 'ok' })
  })
}

/** `GET /api/admin/feedback/<id>/screenshot`: the file as it was stored, never cached, never sniffed. */
export function answerFeedbackScreenshot(
  id: string,
  context: AdminContext,
): Promise<Response> {
  return forOwner(context, async (db) => {
    if (!feedbackIdSchema.safeParse(id).success)
      return answer(400, { status: 'invalid' })
    const rows = await db
      .select({ key: feedback.screenshotKey })
      .from(feedback)
      .where(eq(feedback.id, id))
    const key = rows.at(0)?.key ?? null
    if (key === null) return answer(404, { status: 'not-found' })
    if (context.storage === null) return answer(503, { status: 'unavailable' })
    const file = await context.storage.get(key)
    if (file === null || file.body === null)
      return answer(404, { status: 'not-found' })
    return new Response(file.body, {
      status: 200,
      headers: {
        // Only the types the form accepts are served as what they are; anything else as bytes.
        'content-type': SCREENSHOT_TYPES.has(file.type)
          ? file.type
          : 'application/octet-stream',
        'cache-control': 'private, no-store',
        'x-content-type-options': 'nosniff',
      },
    })
  })
}

const SCREENSHOT_TYPES: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
])

/**
 * `GET /api/admin/funnel`: the last `FUNNEL_WEEKS` ISO weeks: accounts per step (newest first, zeros
 * included), and visits without an account per step, language and device (only what there is).
 */
export function answerFunnel(context: AdminContext): Promise<Response> {
  return forOwner(context, async (db) => {
    const now = (context.now ?? (() => new Date()))()
    const [weeks, guests]: [FunnelWeek[], GuestWeekCount[]] = await Promise.all(
      [
        weeklyFunnel(
          db,
          FUNNEL_WEEKS,
          now,
          notCountedIds(context.ownerIds, context.funnelExcludedIds),
        ),
        guestFunnel(db, context.guestCounter ?? null, FUNNEL_WEEKS, now),
      ],
    )
    return answer(200, { status: 'ok', weeks, guests })
  })
}

/** `{ "ownerId": "..." }`: an account id is far shorter than this. */
const MAX_REMOVAL_BODY_BYTES = 1024
const removalSchema = z.strictObject({ ownerId: z.string().min(1).max(200) })

/**
 * `POST /api/admin/events/remove` with `{ ownerId }`: the owner removes one account's funnel
 * events on its written objection (privacy text). From the app's own page only.
 */
export function answerEventsRemoval(
  request: Request,
  context: AdminContext,
): Promise<Response> {
  return forOwner(context, async (db) => {
    if (request.headers.get('origin') !== new URL(request.url).origin)
      return answer(403, { status: 'forbidden' })
    const data = await readUpTo(request, MAX_REMOVAL_BODY_BYTES)
    if (data === null) return answer(413, { status: 'too-large' })
    let json: unknown
    try {
      json = JSON.parse(new TextDecoder().decode(data))
    } catch {
      return answer(400, { status: 'invalid' })
    }
    const body = removalSchema.safeParse(json)
    if (!body.success) return answer(400, { status: 'invalid' })
    return answer(200, {
      status: 'ok',
      removed: await removeEventsOf(db, body.data.ownerId),
    })
  })
}
