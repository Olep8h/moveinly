// A backup is a folder named by the UTC time the job started, to the minute: `2026-12-13T0517Z/`.
// Names sort by time, and two runs never share one (the bucket lock refuses an overwrite anyway).
import { BACKUP_FILES, MAX_BACKUP_AGE_DAYS } from './settings'

const FOLDER = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})(\d{2})Z$/

const two = (n: number) => String(n).padStart(2, '0')

export function folderOf(time: Date): string {
  return (
    `${time.getUTCFullYear()}-${two(time.getUTCMonth() + 1)}-${two(time.getUTCDate())}` +
    `T${two(time.getUTCHours())}${two(time.getUTCMinutes())}Z`
  )
}

/** The time a folder's name stands for, or null for any other name. */
export function timeOfFolder(name: string): Date | null {
  const match = FOLDER.exec(name)
  if (!match) return null
  const [year, month, day, hour, minute] = match.slice(1).map(Number)
  const time = new Date(Date.UTC(year, month - 1, day, hour, minute))
  return folderOf(time) === name ? time : null
}

/**
 * The newest folder that holds all three files of a backup, from a listing of the bucket's keys;
 * null when there is none. A folder with a file missing (a run that failed halfway) is passed over.
 */
export function newestBackup(keys: readonly string[]): string | null {
  const files = new Map<string, Set<string>>()
  for (const key of keys) {
    const slash = key.indexOf('/')
    if (slash < 0) continue
    const folder = key.slice(0, slash)
    if (!timeOfFolder(folder)) continue
    const set = files.get(folder) ?? new Set<string>()
    set.add(key.slice(slash + 1))
    files.set(folder, set)
  }
  const whole = [...files]
    .filter(([, set]) =>
      Object.values(BACKUP_FILES).every((file) => set.has(file)),
    )
    .map(([folder]) => folder)
    .sort()
  return whole.at(-1) ?? null
}

/** Whole days from a folder's time to `now`. */
export function ageInDays(folder: string, now: Date): number {
  const time = timeOfFolder(folder)
  if (!time) throw new Error('Not a backup folder')
  return Math.floor((now.getTime() - time.getTime()) / 86_400_000)
}

/** Over MAX_BACKUP_AGE_DAYS old, to the minute. */
export function isTooOld(folder: string, now: Date): boolean {
  const time = timeOfFolder(folder)
  if (!time) throw new Error('Not a backup folder')
  return now.getTime() - time.getTime() > MAX_BACKUP_AGE_DAYS * 86_400_000
}
