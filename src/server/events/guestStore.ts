// The sums of visits without an account in Postgres (`guest_counts`): finished days come over from the
// counter at night, and the owner's funnel reads them with the days the counter still holds.
import { gte, sql } from 'drizzle-orm'
import { guestCounts } from '#/db/schema'
import { GUEST_LOCALES } from './guestSteps'
import type { ProjectsDb } from '#/server/projects/store'
import type { GuestCounter } from './guestCounts'
import type { GuestCount, GuestLocale } from './guestSteps'

const DAY_MS = 24 * 60 * 60 * 1000
const utcDay = (time: Date) => time.toISOString().slice(0, 10)

/**
 * Copies every finished day (UTC) as whole sums, then lets the counter forget it: a night that
 * broke in between writes the same numbers again. Resolves to how many days came over.
 */
export async function copyGuestCounts(
  db: ProjectsDb,
  counter: GuestCounter,
  now: Date,
): Promise<number> {
  const today = utcDay(now)
  const finished = (await counter.counts()).filter(({ day }) => day < today)
  if (finished.length === 0) return 0
  await db
    .insert(guestCounts)
    .values(finished)
    .onConflictDoUpdate({
      target: [
        guestCounts.day,
        guestCounts.step,
        guestCounts.locale,
        guestCounts.phone,
      ],
      set: { visits: sql`excluded.visits` },
    })
  const days = [...new Set(finished.map(({ day }) => day))]
  await counter.forget(days)
  return days.length
}

/** Visits of an ISO week that did a step, by page language and whether on a phone. */
export interface GuestWeekCount {
  /** ISO week, `2026-W49`. */
  week: string
  step: string
  locale: GuestLocale
  phone: boolean
  visits: number
}

/** The ISO week a day (`2026-12-16`) is in. */
export function isoWeekOf(day: string): string {
  const date = new Date(`${day}T00:00:00Z`)
  // The week belongs to the year its Thursday is in.
  const thursday = new Date(
    date.getTime() + (3 - ((date.getUTCDay() + 6) % 7)) * DAY_MS,
  )
  const year = thursday.getUTCFullYear()
  const week =
    1 + Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / (7 * DAY_MS))
  return `${year}-W${String(week).padStart(2, '0')}`
}

/** The last `weeks` ISO weeks up to the one `now` is in, only the sums there are. */
export async function guestFunnel(
  db: ProjectsDb,
  counter: GuestCounter | null,
  weeks: number,
  now: Date,
): Promise<GuestWeekCount[]> {
  const monday = now.getTime() - ((now.getUTCDay() + 6) % 7) * DAY_MS
  const first = utcDay(new Date(monday - (weeks - 1) * 7 * DAY_MS))
  const held = counter === null ? [] : await counter.counts()
  const heldDays = new Set(held.map(({ day }) => day))
  const stored = await db
    .select()
    .from(guestCounts)
    .where(gte(guestCounts.day, first))
  const sums = new Map<string, GuestWeekCount>()
  const add = ({ day, step, locale, phone, visits }: GuestCount) => {
    const week = isoWeekOf(day)
    const key = [week, step, locale, phone].join('|')
    const sum = sums.get(key)
    if (sum) sum.visits += visits
    else sums.set(key, { week, step, locale, phone, visits })
  }
  for (const row of stored) {
    const locale = GUEST_LOCALES.find((each) => each === row.locale)
    // A day the counter still holds is counted from there: copied, and not forgotten yet.
    if (locale && !heldDays.has(row.day)) add({ ...row, locale })
  }
  for (const count of held) if (count.day >= first) add(count)
  return [...sums.values()]
}
