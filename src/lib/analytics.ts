// Cloudflare Web Analytics (owner, 2026-12-03): page views without cookies or a profile of a person.
// Only the production build carries the beacon (`pnpm run deploy` sets `MOVEINLY_ANALYTICS=on`):
// not the preview Worker, local development or the e2e runs, so they never count as visits.

/** The site `moveinly.app` in Web Analytics (since 2026-12-10; JS snippet, automatic setup off). Public: it is in every page's HTML. */
export const PRODUCTION_BEACON_TOKEN = '3bc63af2554645638d65be91d1c2a0f2'

const BEACON_SRC = 'https://static.cloudflareinsights.com/beacon.min.js'

/** The beacon's script tag as Cloudflare's snippet has it, or null when this build has no analytics. */
export function beaconScript(isOn: boolean): {
  type: 'module'
  src: string
  'data-cf-beacon': string
} | null {
  if (!isOn) return null
  return {
    type: 'module',
    src: BEACON_SRC,
    'data-cf-beacon': JSON.stringify({ token: PRODUCTION_BEACON_TOKEN }),
  }
}

declare const __ANALYTICS__: boolean | undefined

/** Whether this build was made with analytics on (see `define` in vite.config.ts). */
export const isAnalyticsBuild = (): boolean =>
  typeof __ANALYTICS__ === 'boolean' && __ANALYTICS__
