// The funnel's events in Postgres: one row the first time an account does something, or once a
// day for the events that repeat (`DAILY_EVENTS`), and the weekly funnel over them for the owner.
import { eq, sql } from 'drizzle-orm'
import { productEvents } from '#/db/schema'
import { DAILY_EVENTS, EVENT_NAMES, isEventName } from './names'
import type { ProjectsDb } from '#/server/projects/store'
import type { EventName } from './names'

/** Retention (owner, 2026-12-03): events are kept 13 months; weekly sums without ids may stay longer. */
export const EVENTS_KEPT_MONTHS = 13

/** The UTC day of a time, as Postgres writes a `date`. */
const utcDay = (time: Date) => time.toISOString().slice(0, 10)

/**
 * Notes that an account did `name` at `now`. A repeat is no error and adds nothing: the unique
 * (account, name, day) catches one on the same day, and for once-only events an earlier row on
 * any day does.
 */
export async function recordEvent(
  db: ProjectsDb,
  ownerId: string,
  name: EventName,
  now: Date,
): Promise<void> {
  const day = utcDay(now)
  const onceOnly = !DAILY_EVENTS.has(name)
  await db.execute(sql`
    insert into ${productEvents} (owner_id, name, day, created_at)
    select ${ownerId}, ${name}, ${day}::date, ${now.toISOString()}::timestamptz
    where not ${onceOnly} or not exists (
      select 1 from ${productEvents} where owner_id = ${ownerId} and name = ${name}
    )
    on conflict (owner_id, name, day) do nothing
  `)
}

/**
 * Removes every event of an account (closing it, or the owner acting on a written objection).
 * Resolves to how many went; other accounts' events stay.
 */
export async function removeEventsOf(
  db: ProjectsDb,
  ownerId: string,
): Promise<number> {
  const removed = await db
    .delete(productEvents)
    .where(eq(productEvents.ownerId, ownerId))
    .returning({ id: productEvents.id })
  return removed.length
}

export interface FunnelWeek {
  /** ISO week, `2026-W49`. */
  week: string
  /** Distinct accounts that did each step in that week. */
  counts: Record<EventName, number>
}

interface FunnelRow {
  week: string
  name: string | null
  accounts: number | string
}

/** The rows of `db.execute`: Neon over HTTP gives `{ rows }`, other drivers may give the array. */
const rowsOf = <T>(result: unknown): T[] =>
  Array.isArray(result) ? (result as T[]) : (result as { rows: T[] }).rows

const emptyCounts = (): Record<EventName, number> =>
  Object.fromEntries(EVENT_NAMES.map((name) => [name, 0])) as Record<
    EventName,
    number
  >

/** The last `weeks` ISO weeks (UTC) up to the one `now` is in, newest first; a week with nothing has zeros. */
export async function weeklyFunnel(
  db: ProjectsDb,
  weeks: number,
  now: Date,
): Promise<FunnelWeek[]> {
  const count = Math.max(1, Math.floor(weeks))
  const result: unknown = await db.execute(sql`
    with bounds as (
      select date_trunc('week', ${now.toISOString()}::timestamptz at time zone 'UTC') as current
    ), weeks as (
      select generate_series(
        bounds.current - make_interval(weeks => ${count - 1}::int),
        bounds.current,
        interval '1 week'
      ) as start
      from bounds
    )
    select
      to_char(weeks.start, 'IYYY-"W"IW') as week,
      events.name as name,
      count(distinct events.owner_id)::int as accounts
    from weeks
    left join ${productEvents} as events
      on events.created_at >= weeks.start at time zone 'UTC'
      and events.created_at < (weeks.start + interval '1 week') at time zone 'UTC'
    group by weeks.start, events.name
    order by weeks.start desc
  `)
  const byWeek = new Map<string, FunnelWeek>()
  for (const row of rowsOf<FunnelRow>(result)) {
    let entry = byWeek.get(row.week)
    if (entry === undefined) {
      entry = { week: row.week, counts: emptyCounts() }
      byWeek.set(row.week, entry)
    }
    // A name no longer in the list (an old event) is left out.
    if (isEventName(row.name)) entry.counts[row.name] = Number(row.accounts)
  }
  return [...byWeek.values()]
}
