// The funnel's events in Postgres: one row the first time an account does something, or once a
// day for the events that repeat (`DAILY_EVENTS`), and the weekly funnel over them for the owner.
import { and, eq, inArray, lt, notExists, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { funnelWeeks, productEvents } from '#/db/schema'
import { DAILY_EVENTS, EVENT_NAMES, isEventName } from './names'
import type { ProjectsDb } from '#/server/projects/store'
import type { EventName } from './names'

/** Retention (owner, 2026-12-03): events are kept 13 months; weekly sums without ids may stay longer. */
export const EVENTS_KEPT_MONTHS = 13
/**
 * A sign-up whose address was never confirmed is removed after this many days (owner, 2026-12-04;
 * the privacy text says so): `signed_up` is written when the account is made, before it can sign in.
 */
export const UNCONFIRMED_SIGN_UP_KEPT_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

/** The UTC day of a time, as Postgres writes a `date`. */
const utcDay = (time: Date) => time.toISOString().slice(0, 10)

/**
 * Notes that an account did each of `names` at `now`, in one statement. A repeat is no error and
 * adds nothing: the unique (account, name, day) catches one on the same day, and for once-only
 * events an earlier row on any day does.
 */
export async function recordEvents(
  db: ProjectsDb,
  ownerId: string,
  names: readonly EventName[],
  now: Date,
): Promise<void> {
  const steps = [...new Set(names)]
  if (steps.length === 0) return
  const rows = sql.join(
    steps.map(
      (name) => sql`(${name}::text, ${!DAILY_EVENTS.has(name)}::boolean)`,
    ),
    sql`, `,
  )
  await db.execute(sql`
    insert into ${productEvents} (owner_id, name, day, created_at)
    select ${ownerId}, step.name, ${utcDay(now)}::date, ${now.toISOString()}::timestamptz
    from (values ${rows}) as step (name, once_only)
    where not step.once_only or not exists (
      select 1 from ${productEvents} as earlier
      where earlier.owner_id = ${ownerId} and earlier.name = step.name
    )
    on conflict (owner_id, name, day) do nothing
  `)
}

/** Notes one step (see `recordEvents`). */
export const recordEvent = (
  db: ProjectsDb,
  ownerId: string,
  name: EventName,
  now: Date,
): Promise<void> => recordEvents(db, ownerId, [name], now)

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

/**
 * A condition on `events.owner_id` that leaves out the accounts not counted (`notCountedIds`: the
 * owner's `OWNER_USER_IDS` and test accounts `FUNNEL_EXCLUDED_IDS`): their visits and tests are not
 * users' steps (owner, 2026-12-04).
 */
const notOwner = (leaveOut: readonly string[]) =>
  leaveOut.length === 0
    ? sql`true`
    : sql`events.owner_id not in (${sql.join(
        leaveOut.map((id) => sql`${id}`),
        sql`, `,
      )})`

/**
 * Keeps the sums of every finished ISO week (UTC) from the week of the oldest event on, that is
 * not kept yet: distinct accounts per name, zeros included, no account ids, none of `leaveOut`
 * (the owner's accounts). Resolves to how many weeks were kept. Run before anything removes
 * events, so their removal changes no past week.
 */
export async function freezeFunnelWeeks(
  db: ProjectsDb,
  now: Date,
  leaveOut: readonly string[],
): Promise<number> {
  const names = sql.join(
    EVENT_NAMES.map((name) => sql`${name}`),
    sql`, `,
  )
  const result: unknown = await db.execute(sql`
    with bounds as (
      select
        date_trunc('week', min(created_at) at time zone 'UTC') as first,
        date_trunc('week', ${now.toISOString()}::timestamptz at time zone 'UTC') as current
      from ${productEvents}
    ), weeks as (
      select start from bounds,
        generate_series(bounds.first, bounds.current - interval '1 week', interval '1 week') as start
      where bounds.first is not null
        and not exists (
          select 1 from ${funnelWeeks} kept
          where kept.week = to_char(start, 'IYYY-"W"IW')
        )
    ), names as (
      select unnest(array[${names}]::text[]) as name
    ), sums as (
      insert into ${funnelWeeks} (week, name, accounts)
      select
        to_char(weeks.start, 'IYYY-"W"IW'),
        names.name,
        (
          select count(distinct events.owner_id)::int from ${productEvents} as events
          where events.name = names.name
            and ${notOwner(leaveOut)}
            and events.created_at >= weeks.start at time zone 'UTC'
            and events.created_at < (weeks.start + interval '1 week') at time zone 'UTC'
        )
      from weeks cross join names
      on conflict (week, name) do nothing
      returning week
    )
    select count(distinct week)::int as weeks from sums
  `)
  const rows = rowsOf<{ weeks: number | string }>(result)
  return rows.length === 0 ? 0 : Number(rows[0].weeks)
}

/**
 * Removes `signed_up` of every account that has no `email_confirmed`, once it is older than
 * `UNCONFIRMED_SIGN_UP_KEPT_DAYS`. The account's other events are not touched (it cannot have
 * any: it never had a session). Resolves to how many went.
 */
export async function removeUnconfirmedSignUps(
  db: ProjectsDb,
  now: Date,
): Promise<number> {
  const confirmed = alias(productEvents, 'confirmed')
  const removed = await db
    .delete(productEvents)
    .where(
      and(
        eq(productEvents.name, 'signed_up'),
        lt(
          productEvents.createdAt,
          new Date(now.getTime() - UNCONFIRMED_SIGN_UP_KEPT_DAYS * DAY_MS),
        ),
        notExists(
          db
            .select({ one: sql`1` })
            .from(confirmed)
            .where(
              and(
                eq(confirmed.ownerId, productEvents.ownerId),
                eq(confirmed.name, 'email_confirmed'),
              ),
            ),
        ),
      ),
    )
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

/**
 * The last `weeks` ISO weeks (UTC) up to the one `now` is in, newest first; a week with nothing
 * has zeros. The accounts in `leaveOut` (the owner's) are not counted.
 */
export async function weeklyFunnel(
  db: ProjectsDb,
  weeks: number,
  now: Date,
  leaveOut: readonly string[],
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
      and ${notOwner(leaveOut)}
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
  // A kept week shows its kept sums, whatever was removed from the events since.
  const kept = await db
    .select()
    .from(funnelWeeks)
    .where(inArray(funnelWeeks.week, [...byWeek.keys()]))
  const keptWeeks = new Set(kept.map((row) => row.week))
  for (const week of keptWeeks) {
    const entry = byWeek.get(week)
    if (entry) entry.counts = emptyCounts()
  }
  for (const row of kept) {
    const entry = byWeek.get(row.week)
    if (entry && isEventName(row.name)) entry.counts[row.name] = row.accounts
  }
  return [...byWeek.values()]
}
