// What the watch decides and says, pure over the listing of the backup bucket.
import {
  ageInDays,
  isTooOld,
  newestBackup,
} from '../../../scripts/backup/folders'
import { MAX_BACKUP_AGE_DAYS } from '../../../scripts/backup/settings'
import type { OwnerMail } from '../../../src/server/mail/ownerMail'

/** The part of an R2 binding the watch uses: it only lists. */
export interface BackupBucket {
  list: (options: { cursor?: string }) => Promise<{
    objects: { key: string }[]
    truncated: boolean
    cursor?: string
  }>
}

export async function keysOf(bucket: BackupBucket): Promise<string[]> {
  const keys: string[] = []
  let cursor: string | undefined
  do {
    const page = await bucket.list({ cursor })
    keys.push(...page.objects.map((object) => object.key))
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
  return keys
}

/** What is wrong, or null when the newest whole backup is fresh enough. */
export function concernOf(keys: readonly string[], now: Date): string | null {
  const newest = newestBackup(keys)
  if (!newest) return 'There is no whole backup in the bucket.'
  return isTooOld(newest, now)
    ? `The newest whole backup is ${newest}, ${ageInDays(newest, now)} days old (the limit is ${MAX_BACKUP_AGE_DAYS}).`
    : null
}

export const watchMail = (concern: string): OwnerMail => ({
  subject: 'moveinly: no fresh backup',
  text: [
    concern,
    '',
    'The backup runs on your Mac on Sundays after 09:00, or the next time it is on. Was the Mac off, or did the job fail?',
    'Log: ~/Library/Logs/moveinly-backup.log on the Mac. To back up now: pnpm backup:now.',
    'What to do: docs/backup.md, "When a backup fails".',
    '',
    'This mail comes once a day until there is a fresh backup.',
  ].join('\n'),
})
