// The nightly removal of what is kept no longer (owner, 2026-12-03; the privacy text promises it):
// screenshots of the feedback form after 90 days, messages a year after they were marked done, the
// funnel's events after 13 months, a sign-up never confirmed after 30 days, and gives back the
// attempts of plan generations that never finished (running over 10 minutes: `lost`; their objects
// remove their own answers after 30 days, `src/server/planDrafts`). First of all it keeps
// the sums of every finished week (`freezeFunnelWeeks`), so no removal changes a past number.
// Run by the Worker's cron (`scheduled` in `src/server.ts`).
// A screenshot's file goes first and its key only after it: when the storage cannot delete the
// file, the key stays and the next night tries again; a message with a key left is not removed.
import { and, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm'
import { feedback, productEvents } from '#/db/schema'
import { copyGuestCounts } from '#/server/events/guestStore'
import {
  EVENTS_KEPT_MONTHS,
  freezeFunnelWeeks,
  removeUnconfirmedSignUps,
} from '#/server/events/store'
import {
  FEEDBACK_KEPT_DAYS_AFTER_DONE,
  SCREENSHOT_KEPT_DAYS,
} from '#/server/feedback/store'
import { sweepStaleGenerations } from '#/server/planDrafts/generations'
import type { GuestCounter } from '#/server/events/guestCounts'
import type { ImageStorage } from '#/server/images/storage'
import type { ProjectsDb } from '#/server/projects/store'

/** The storage deletes at most this many files in one request. */
const SCREENSHOTS_PER_RUN = 1000
const DAY_MS = 24 * 60 * 60 * 1000

export interface RetentionResult {
  /** Finished weeks whose sums were kept this night. */
  frozenWeeks: number
  feedback: number
  screenshots: number
  events: number
  unconfirmedSignUps: number
  /** Plan generations given up as lost, their attempts given back. */
  lostGenerations: number
}

/** `ownerIds`: the accounts not counted (`notCountedIds`: the owner's and the test accounts), left out of the kept sums. */
export async function runRetention(
  db: ProjectsDb,
  storage: Pick<ImageStorage, 'remove'> | null,
  now: Date,
  ownerIds: readonly string[],
): Promise<RetentionResult> {
  const frozenWeeks = await freezeFunnelWeeks(db, now, ownerIds)
  const screenshots = await removeOldScreenshots(db, storage, now)
  const gone = await db
    .delete(feedback)
    .where(
      and(
        lt(
          feedback.doneAt,
          new Date(now.getTime() - FEEDBACK_KEPT_DAYS_AFTER_DONE * DAY_MS),
        ),
        isNull(feedback.screenshotKey),
      ),
    )
    .returning({ id: feedback.id })
  const events = await db
    .delete(productEvents)
    .where(lt(productEvents.day, utcDay(monthsBefore(now, EVENTS_KEPT_MONTHS))))
    .returning({ id: sql`1` })
  const unconfirmedSignUps = await removeUnconfirmedSignUps(db, now)
  const lostGenerations = await sweepStaleGenerations(db, now)
  return {
    frozenWeeks,
    feedback: gone.length,
    screenshots,
    events: events.length,
    unconfirmedSignUps,
    lostGenerations,
  }
}

async function removeOldScreenshots(
  db: ProjectsDb,
  storage: Pick<ImageStorage, 'remove'> | null,
  now: Date,
): Promise<number> {
  if (!storage) return 0
  const old = await db
    .select({ id: feedback.id, key: feedback.screenshotKey })
    .from(feedback)
    .where(
      and(
        isNotNull(feedback.screenshotKey),
        lt(
          feedback.screenshotAt,
          new Date(now.getTime() - SCREENSHOT_KEPT_DAYS * DAY_MS),
        ),
      ),
    )
    .limit(SCREENSHOTS_PER_RUN)
  const keys = old.flatMap((row) => (row.key === null ? [] : [row.key]))
  if (keys.length === 0) return 0
  try {
    await storage.remove(keys)
  } catch {
    return 0
  }
  const cleared = await db
    .update(feedback)
    .set({ screenshotKey: null, screenshotAt: null })
    .where(
      inArray(
        feedback.id,
        old.map((row) => row.id),
      ),
    )
    .returning({ id: feedback.id })
  return cleared.length
}

/** The same moment `months` earlier, on the last day of a shorter month when the day is not in it. */
function monthsBefore(now: Date, months: number): Date {
  const result = new Date(now)
  const day = result.getUTCDate()
  result.setUTCDate(1)
  result.setUTCMonth(result.getUTCMonth() - months)
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate()
  result.setUTCDate(Math.min(day, lastDay))
  return result
}

const utcDay = (time: Date) => time.toISOString().slice(0, 10)

export interface RetentionJobDeps {
  db: ProjectsDb | null
  storage: Pick<ImageStorage, 'remove'> | null
  /** The counter of visits without an account: its finished days are copied to the database. */
  guestCounter: GuestCounter | null
  now: Date
  /** The accounts not counted (`notCountedIds`: `OWNER_USER_IDS` and `FUNNEL_EXCLUDED_IDS`): left out of the kept weekly sums. */
  ownerIds: readonly string[]
  /** Workers Logs keep what is written here. */
  log: (message: string, details: object) => void
}

/**
 * The cron's run: nothing without a database, else the visits' finished days copied (when that
 * fails, the next night copies them, and the rest still runs), then `runRetention`; counts logged.
 */
export async function runRetentionJob(deps: RetentionJobDeps): Promise<void> {
  if (!deps.db) {
    deps.log('retention', { skipped: 'no-database' })
    return
  }
  if (deps.guestCounter) {
    try {
      const days = await copyGuestCounts(deps.db, deps.guestCounter, deps.now)
      deps.log('guest counts', { days })
    } catch (error) {
      deps.log('guest counts', { failed: String(error) })
    }
  }
  deps.log(
    'retention',
    await runRetention(deps.db, deps.storage, deps.now, deps.ownerIds),
  )
}
