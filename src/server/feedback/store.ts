// Messages of the feedback form in Postgres. Plain functions over a database; the request was
// already checked (`api.ts`), and only the owner's pages list or mark them (Task 7).
import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import { feedback } from '#/db/schema'
import type { ImageStorage } from '#/server/images/storage'
import type { ProjectsDb } from '#/server/projects/store'
import type { Topic } from './schema'

export type FeedbackRow = typeof feedback.$inferSelect
export type NewFeedback = typeof feedback.$inferInsert

/** Retention (owner, 2026-12-03): a message is kept this long after it was marked done. */
export const FEEDBACK_KEPT_DAYS_AFTER_DONE = 365
/** Retention: a screenshot is kept this long after it was sent. */
export const SCREENSHOT_KEPT_DAYS = 90
/** The owner's list shows at most this many, newest first. */
export const FEEDBACK_LIST_LIMIT = 200

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface FeedbackFilter {
  topic?: Topic
  /** ISO 3166-1 alpha-2, either case. */
  country?: string
  state: 'new' | 'done' | 'all'
}

export async function saveFeedback(
  db: ProjectsDb,
  row: NewFeedback,
): Promise<{ id: string }> {
  const [saved] = await db
    .insert(feedback)
    .values(row)
    .returning({ id: feedback.id })
  return saved
}

export async function listFeedback(
  db: ProjectsDb,
  filter: FeedbackFilter,
): Promise<FeedbackRow[]> {
  const conditions = [
    filter.topic === undefined ? undefined : eq(feedback.topic, filter.topic),
    filter.country === undefined
      ? undefined
      : eq(feedback.country, filter.country.toUpperCase()),
    filter.state === 'new'
      ? isNull(feedback.doneAt)
      : filter.state === 'done'
        ? isNotNull(feedback.doneAt)
        : undefined,
  ]
  return db
    .select()
    .from(feedback)
    .where(and(...conditions))
    .orderBy(desc(feedback.createdAt), desc(feedback.id))
    .limit(FEEDBACK_LIST_LIMIT)
}

/** Marks a message done (a second time keeps the first date). False when there is no such message. */
export async function markFeedbackDone(
  db: ProjectsDb,
  id: string,
): Promise<boolean> {
  if (!UUID.test(id)) return false
  const rows = await db
    .update(feedback)
    .set({ doneAt: sql`coalesce(${feedback.doneAt}, now())` })
    .where(eq(feedback.id, id))
    .returning({ id: feedback.id })
  return rows.length > 0
}

/**
 * Removes an account's messages (closing it): each screenshot file first, then its row, so a
 * row never goes while its file is still kept. A row whose file could not be deleted (the storage
 * refused, or there is none) stays, and is counted as `kept`, for the next attempt. Guests'
 * messages and other accounts' stay.
 */
export async function removeFeedbackOf(
  db: ProjectsDb,
  storage: ImageStorage | null,
  ownerId: string,
): Promise<{ removed: number; kept: number }> {
  const rows = await db
    .select({ id: feedback.id, key: feedback.screenshotKey })
    .from(feedback)
    .where(eq(feedback.ownerId, ownerId))
  const ready: string[] = []
  let kept = 0
  for (const row of rows) {
    if (row.key === null) {
      ready.push(row.id)
      continue
    }
    try {
      if (storage === null) throw new Error('no storage')
      await storage.remove([row.key])
      ready.push(row.id)
    } catch {
      kept++
    }
  }
  if (ready.length === 0) return { removed: 0, kept }
  const removed = await db
    .delete(feedback)
    .where(and(eq(feedback.ownerId, ownerId), inArray(feedback.id, ready)))
    .returning({ id: feedback.id })
  return { removed: removed.length, kept }
}
