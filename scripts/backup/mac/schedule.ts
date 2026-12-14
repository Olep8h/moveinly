// When the Mac makes a backup: launchd starts the job every day at 09:00, after a missed start on
// waking up, and at sign-in; the job runs only when no backup has been made since the last Sunday
// 09:00. So a Sunday the Mac was off, and a Sunday that failed, are made up for the next day.

const SUNDAY = 0
const HOUR = 9

/** The last Sunday 09:00 that has passed, in the Mac's own time. */
export function lastSunday(now: Date): Date {
  const time = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - ((now.getDay() - SUNDAY + 7) % 7),
    HOUR,
  )
  if (time > now) time.setDate(time.getDate() - 7)
  return time
}

/** `last` is when the last good backup started; null when there is none. */
export const isDue = (last: Date | null, now: Date): boolean =>
  last === null || last < lastSunday(now)

/** The stamp file's text as a time; anything unreadable or in the future counts as no backup. */
export function readStamp(text: string, now: Date): Date | null {
  const time = new Date(text.trim())
  return Number.isNaN(time.getTime()) || time > now ? null : time
}
