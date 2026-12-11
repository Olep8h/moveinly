// Where the site lives (owner, 2026-12-10: https://moveinly.app is the address for everyone).
// The one setting is `vars.APP_ORIGIN` in wrangler.jsonc, per environment: the Worker reads it at
// run time (`src/server/site.ts`), the build reads it from the same file (`vite.config.ts`), and
// this module gives the build's value to code that runs on both sides (the pages' heads).

/**
 * Production's origin, for what always names production whichever build it is in: the address in
 * the user agent of our requests to shops (it says who is asking). A test holds it equal to
 * production's `APP_ORIGIN` in wrangler.jsonc.
 */
export const PRODUCTION_ORIGIN = 'https://moveinly.app'

declare const __APP_ORIGIN__: string | undefined

/** The origin of the site this build is for (`APP_ORIGIN` of its environment); production's outside a Vite build. */
export function appOrigin(): string {
  return typeof __APP_ORIGIN__ === 'string' ? __APP_ORIGIN__ : PRODUCTION_ORIGIN
}

/** An address of this site: `path` (with its query, if any) on `origin`. */
export const siteUrl = (path: string, origin: string = appOrigin()): string =>
  new URL(path, origin).href
