// The backup Worker's decisions, pure: what the container is given, who may start a run by hand,
// how a stopped container's exit is read, and whether last week's backup is there.
import type { AlertSettings } from '../../../scripts/backup/alert'
import { ageInDays, newestBackup } from '../../../scripts/backup/folders'
import { MAX_BACKUP_AGE_DAYS } from '../../../scripts/backup/settings'

/** Everything the job (scripts/backup/run.ts) reads; nothing else of the Worker goes in. */
export const CONTAINER_ENV_KEYS = [
  'BACKUP_DATABASE_URL',
  'BACKUP_STORAGE_ENDPOINT',
  'BACKUP_STORAGE_REGION',
  'BACKUP_STORAGE_ACCESS_KEY_ID',
  'BACKUP_STORAGE_SECRET_ACCESS_KEY',
  'BACKUP_R2_ENDPOINT',
  'BACKUP_R2_BUCKET',
  'BACKUP_R2_ACCESS_KEY_ID',
  'BACKUP_R2_SECRET_ACCESS_KEY',
  'BACKUP_AGE_RECIPIENT',
  'RESEND_API_KEY',
  'BACKUP_ALERT_TO',
  'MAIL_FROM',
] as const

const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : ''

export function containerEnv(env: Record<string, unknown>): {
  env: Record<string, string>
  missing: string[]
} {
  const given: Record<string, string> = {}
  const missing: string[] = []
  for (const key of CONTAINER_ENV_KEYS) {
    const value = text(env[key])
    if (value) given[key] = value
    else missing.push(key)
  }
  return { env: given, missing }
}

export function alertSettingsOf(
  env: Record<string, unknown>,
): AlertSettings | null {
  const settings = {
    apiKey: text(env.RESEND_API_KEY),
    to: text(env.BACKUP_ALERT_TO),
    from: text(env.MAIL_FROM),
  }
  return settings.apiKey && settings.to && settings.from ? settings : null
}

export type Route = 'run' | 'alert-test' | 'not-found'

/**
 * A run or a test mail by hand: POST /run or /alert-test with `Authorization: Bearer <token>`
 * (the secret BACKUP_TRIGGER_TOKEN). Anything else, a wrong token included, is "not found".
 */
export async function routeOf(
  request: Request,
  token: unknown,
): Promise<Route> {
  const path = new URL(request.url).pathname
  if (request.method !== 'POST' || (path !== '/run' && path !== '/alert-test'))
    return 'not-found'
  const expected = text(token)
  const given =
    /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? ''
  if (expected.length < 32 || !(await sameSecret(given, expected)))
    return 'not-found'
  return path === '/run' ? 'run' : 'alert-test'
}

/** Compares digests in constant time, so the time taken says nothing about the token. */
async function sameSecret(a: string, b: string): Promise<boolean> {
  const digest = async (s: string) =>
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)),
    )
  const [x, y] = await Promise.all([digest(a), digest(b)])
  let difference = 0
  for (let i = 0; i < x.length; i++) difference |= x[i] ^ y[i]
  return difference === 0
}

/** The exit code `monitor()` rejects with, or null when the error carries none. */
export function exitCodeOf(error: unknown): number | null {
  const code =
    typeof error === 'object' && error !== null && 'exitCode' in error
      ? error.exitCode
      : null
  return typeof code === 'number' && Number.isInteger(code) ? code : null
}

/**
 * Before a scheduled run: is the newest backup older than it should be? Null when it is fine or
 * when there is none yet (before the first run). Catches a run that died without a word.
 */
export function stalenessNote(
  keys: readonly string[],
  now: Date,
): string | null {
  const newest = newestBackup(keys)
  if (!newest) return null
  const days = ageInDays(newest, now)
  return days > MAX_BACKUP_AGE_DAYS
    ? `The newest whole backup is ${newest}, ${days} days old: last week's run left none.`
    : null
}
