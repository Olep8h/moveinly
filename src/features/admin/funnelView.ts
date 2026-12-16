// The weekly funnel's table, pure: when a week starts, and whether anything happened at all.
import { GUEST_STEPS, stepKey } from '#/server/events/guestSteps'
import type { GuestLocale, GuestStepName } from '#/server/events/guestSteps'
import type { GuestWeekCount } from '#/server/events/guestStore'
import type { Funnel } from './remote'

/** The Monday (UTC) an ISO week such as `2026-W49` starts on; null for anything else. */
export function weekStartOf(isoWeek: string): Date | null {
  const match = /^(\d{4})-W(\d{2})$/.exec(isoWeek)
  if (match === null) return null
  const year = Number(match[1])
  const week = Number(match[2])
  if (week < 1 || week > 53) return null
  // Week 1 is the week with the year's first Thursday, so it holds 4 January.
  const fourth = new Date(Date.UTC(year, 0, 4))
  const mondayOfWeek1 = Date.UTC(year, 0, 4 - ((fourth.getUTCDay() + 6) % 7))
  return new Date(mondayOfWeek1 + (week - 1) * 7 * 86_400_000)
}

/** True when no step has anyone in any of the weeks, with an account or without. */
export const funnelIsEmpty = ({ weeks, guests }: Funnel): boolean =>
  guests.length === 0 &&
  weeks.every((week) =>
    Object.values(week.counts).every((count) => count === 0),
  )

/** Which visits are counted; the accounts are not split. */
export interface VisitFilter {
  device: 'all' | 'phone' | 'other'
  locale: 'all' | GuestLocale
}
export const ALL_VISITS: VisitFilter = { device: 'all', locale: 'all' }

/** Visits that did each step, by week: `visitsBy(...).get('2026-W51')?.get('quiz_done')`. */
export function visitsBy(
  guests: readonly GuestWeekCount[],
  { device, locale }: VisitFilter,
): Map<string, Map<string, number>> {
  const weeks = new Map<string, Map<string, number>>()
  for (const row of guests) {
    if (device !== 'all' && row.phone !== (device === 'phone')) continue
    if (locale !== 'all' && row.locale !== locale) continue
    const steps = weeks.get(row.week) ?? new Map<string, number>()
    weeks.set(row.week, steps)
    steps.set(row.step, (steps.get(row.step) ?? 0) + row.visits)
  }
  return weeks
}

/**
 * What the sign-up loses over this week and the last (owner, 2026-12-16: over half, and the editor
 * opens without an account): accounts made against visits that saw the form; null when none did.
 */
export function signUpLoss({
  weeks,
  guests,
}: Funnel): { seen: number; done: number; lost: number } | null {
  const visits = visitsBy(guests, ALL_VISITS)
  let seen = 0
  let done = 0
  for (const { week, counts } of weeks.slice(0, 2)) {
    seen += visits.get(week)?.get('signup_viewed') ?? 0
    done += counts.signed_up
  }
  if (seen === 0) return null
  const lost = Math.max(0, Math.round((1 - done / seen) * 100))
  return { seen, done, lost }
}

/** The steps that have details, each detail a row of the second table. */
export const DETAILED_STEPS = (
  Object.keys(GUEST_STEPS) as GuestStepName[]
).flatMap((name) =>
  GUEST_STEPS[name].map((detail) => ({
    name,
    detail,
    key: stepKey(name, detail),
  })),
)
