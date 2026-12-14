// The settings of the backup job and of the restore check, from the environment. Values are never
// printed; a missing one is named.
import type { AlertSettings } from './alert'
import type { BucketSettings } from './bucket'
import { IMAGE_BUCKET } from './settings'
import { isPostQuantumRecipient } from './versions'

export interface JobSettings {
  databaseUrl: string
  images: BucketSettings
  backups: BucketSettings
  recipient: string
  alert: AlertSettings
}

export interface CheckSettings {
  backups: BucketSettings
}

type Env = Record<string, string | undefined>

/** R2's S3 endpoint for a bucket in the EU jurisdiction (the privacy policy keeps data in the EU). */
const R2_EU_ENDPOINT =
  /^https:\/\/[0-9a-f]{32}\.eu\.r2\.cloudflarestorage\.com\/?$/

export type Parsed<T> =
  { ok: true; settings: T } | { ok: false; problems: string[] }

function reader(env: Env) {
  const problems: string[] = []
  const need = (name: string) => {
    const value = env[name]?.trim()
    if (!value) problems.push(`${name} is not set`)
    return value ?? ''
  }
  return { problems, need }
}

/**
 * `BACKUP_REHEARSAL=on` (a local trial against stand-in containers, docs/backup.md) accepts an
 * endpoint that is not R2's; the backup Worker never sets it.
 */
function backupBucket(
  env: Env,
  need: (n: string) => string,
  problems: string[],
  kind: 'write' | 'read',
): BucketSettings {
  const endpoint = need('BACKUP_R2_ENDPOINT')
  if (
    endpoint &&
    env.BACKUP_REHEARSAL !== 'on' &&
    !R2_EU_ENDPOINT.test(endpoint)
  )
    problems.push(
      'BACKUP_R2_ENDPOINT is not an R2 endpoint in the EU jurisdiction',
    )
  // The restore check takes a read-only token when there is one, else the job's own.
  const prefix =
    kind === 'read' && env.BACKUP_R2_READ_ACCESS_KEY_ID?.trim()
      ? 'BACKUP_R2_READ'
      : 'BACKUP_R2'
  return {
    endpoint,
    bucket: need('BACKUP_R2_BUCKET'),
    accessKeyId: need(`${prefix}_ACCESS_KEY_ID`),
    secretAccessKey: need(`${prefix}_SECRET_ACCESS_KEY`),
    region: 'auto',
  }
}

export function jobSettings(env: Env): Parsed<JobSettings> {
  const { problems, need } = reader(env)
  const databaseUrl = need('BACKUP_DATABASE_URL')
  if (databaseUrl && !/^postgres(ql)?:\/\//.test(databaseUrl))
    problems.push('BACKUP_DATABASE_URL is not a connection string')
  if (/-pooler\./.test(databaseUrl))
    problems.push(
      'BACKUP_DATABASE_URL names the pooler: pg_dump needs the direct host',
    )
  const images: BucketSettings = {
    endpoint: need('BACKUP_STORAGE_ENDPOINT'),
    bucket: IMAGE_BUCKET,
    accessKeyId: need('BACKUP_STORAGE_ACCESS_KEY_ID'),
    secretAccessKey: need('BACKUP_STORAGE_SECRET_ACCESS_KEY'),
    region: env.BACKUP_STORAGE_REGION?.trim() || 'auto',
  }
  const backups = backupBucket(env, need, problems, 'write')
  const recipient = need('BACKUP_AGE_RECIPIENT')
  if (recipient && !isPostQuantumRecipient(recipient))
    problems.push(
      'BACKUP_AGE_RECIPIENT is not a post-quantum age recipient (age1pq1…)',
    )
  const alert = {
    apiKey: need('RESEND_API_KEY'),
    to: need('BACKUP_ALERT_TO'),
    from: need('MAIL_FROM'),
  }
  return problems.length > 0
    ? { ok: false, problems }
    : {
        ok: true,
        settings: {
          databaseUrl,
          images,
          backups,
          recipient: recipient.trim(),
          alert,
        },
      }
}

/** Only what the failure mail needs, so that even a run with other settings missing can tell. */
export function alertSettings(env: Env): AlertSettings | null {
  const { problems, need } = reader(env)
  const alert = {
    apiKey: need('RESEND_API_KEY'),
    to: need('BACKUP_ALERT_TO'),
    from: need('MAIL_FROM'),
  }
  return problems.length > 0 ? null : alert
}

export function checkSettings(env: Env): Parsed<CheckSettings> {
  const { problems, need } = reader(env)
  const backups = backupBucket(env, need, problems, 'read')
  return problems.length > 0
    ? { ok: false, problems }
    : { ok: true, settings: { backups } }
}
