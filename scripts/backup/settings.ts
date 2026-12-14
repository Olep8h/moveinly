// The weekly backup of production (docs/backup.md).
// What goes into a backup and where it is kept: plain data, read by the job and the restore check.

/**
 * Tables whose rows stay out of the dump; their definitions stay in, so a restored database is whole.
 * The catalogue comes again from the shops' feeds and the nightly jobs (owner, 2026-12-05).
 * Sessions and verification codes are short-lived secrets: after a restore everyone signs in again.
 * The sign-in service's signing keys (`jwks`, encrypted with a secret of the service we do not
 * have; it makes a new pair when there is none) and its settings (`project_config`: the Google
 * client secret, the mail provider's password; set again in Neon's console) are the service's,
 * not the users' (owner, 2026-12-11).
 */
export const DATA_LEFT_OUT = [
  'public.catalogue_*',
  'neon_auth.session',
  'neon_auth.verification',
  'neon_auth.jwks',
  'neon_auth.project_config',
] as const

/** Neon's bucket with the plan images; feedback screenshots in it are not copied (owner, 2026-12-11). */
export const IMAGE_BUCKET = 'plan-images'
export const SKIPPED_IMAGE_PREFIXES = ['feedback/'] as const

/** The three files of one backup, all encrypted with `age`, in one folder named by its time. */
export const BACKUP_FILES = {
  dump: 'db.dump.age',
  images: 'images.tar.age',
  manifest: 'manifest.json.age',
} as const

/** Older than this, the newest backup makes the watch mail the owner and the restore check fail. */
export const MAX_BACKUP_AGE_DAYS = 8

/** `age` 1.3 is the first that reads and writes post-quantum keys (`age1pq1…`). */
export const MIN_AGE_VERSION = [1, 3, 0] as const

/**
 * A run that is not done by then fails (and mails); a normal one takes a few minutes. Under the
 * 15 minutes for which the backup Worker's `monitor()` keeps its Durable Object awake.
 */
export const JOB_TIME_LIMIT_MS = 12 * 60_000

/** Exit codes of the job: 2 means it failed and the owner was mailed already. */
export const EXIT = { done: 0, failedUnmailed: 1, failedMailed: 2 } as const

/** Where the failure mail sends the owner for the job's log. */
export const LOGS = {
  mac: '~/Library/Logs/moveinly-backup.log on the Mac',
  container:
    'Cloudflare dashboard → Workers → moveinly-backup → Logs (kept 7 days)',
} as const
