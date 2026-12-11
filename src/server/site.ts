// The site's address and what follows from it, as the Worker's variables set them (wrangler.jsonc,
// per environment). Read on every request: they are a few strings, and a change in the dashboard
// takes effect without a build.
import { env } from 'cloudflare:workers'
import { PRODUCTION_ORIGIN } from '#/lib/site'

/** What Resend sends from when `MAIL_FROM` is not set: its onboarding address, to the account's owner only. */
export const FALLBACK_MAIL_FROM = 'moveinly <onboarding@resend.dev>'

export interface SiteSettings {
  /** `APP_ORIGIN`: the site's one address, an https origin with no path. */
  appOrigin: string
  /** `LEGACY_HOSTS` (comma-separated): hosts that only send people on to `appOrigin`. */
  legacyHosts: ReadonlySet<string>
  /**
   * `LEGACY_API_UNTIL` (an ISO date-time): until then a legacy host still answers the app's
   * requests (`/api/`, `/_serverFn/`), so a tab open at the move finishes sending; null: never.
   */
  legacyApiUntil: number | null
  /** `MAIL_FROM`: the sender of the mails to the owner. */
  mailFrom: string
  /** `SEARCH_INDEXING` is "on": search engines may index the site (production only). */
  indexing: boolean
}

const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : ''

/** An https origin as written (no path, query or trailing slash), else null. */
export function originOf(value: unknown): string | null {
  const written = text(value)
  try {
    const url = new URL(written)
    return url.protocol === 'https:' && url.origin === written
      ? url.origin
      : null
  } catch {
    return null
  }
}

/**
 * The settings from the Worker's variables. A missing or malformed value takes the safe side:
 * production's address, no legacy host, no grace for the app's requests, no indexing.
 */
export function siteSettingsOf(vars: Record<string, unknown>): SiteSettings {
  const until = Date.parse(text(vars.LEGACY_API_UNTIL))
  return {
    appOrigin: originOf(vars.APP_ORIGIN) ?? PRODUCTION_ORIGIN,
    legacyHosts: new Set(
      text(vars.LEGACY_HOSTS)
        .split(',')
        .map((host) => host.trim().toLowerCase())
        .filter((host) => host !== ''),
    ),
    legacyApiUntil: Number.isNaN(until) ? null : until,
    mailFrom: text(vars.MAIL_FROM) || FALLBACK_MAIL_FROM,
    indexing: text(vars.SEARCH_INDEXING) === 'on',
  }
}

/** This Worker's settings. */
export const siteSettings = (): SiteSettings => siteSettingsOf(env)
