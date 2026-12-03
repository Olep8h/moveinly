// The weekly funnel's table, pure: when a week starts, and whether anything happened at all.
import type { FunnelWeek } from './remote'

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

/** True when no step has anyone in any of the weeks. */
export const funnelIsEmpty = (weeks: readonly FunnelWeek[]): boolean =>
  weeks.every((week) =>
    Object.values(week.counts).every((count) => count === 0),
  )
