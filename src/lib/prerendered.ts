// The pages that are the same for everyone (owner's rule: nothing from the session or the browser
// database in their first HTML), each in both languages. One list for the build (`pages` in
// vite.config.ts makes a file of each), the Worker (it serves these files itself, so it can move a
// legacy host's visitors: `assets.run_worker_first` in wrangler.jsonc, held equal by a test) and the
// sitemap.

export interface PrerenderedPage {
  /** The English address (no prefix). */
  en: string
  /** The Czech address (under `/cs`). */
  cs: string
}

export const PRERENDERED_PATHS: ReadonlyArray<PrerenderedPage> = [
  { en: '/', cs: '/cs' },
  { en: '/privacy', cs: '/cs/privacy' },
  { en: '/terms', cs: '/cs/terms' },
]

/** The home page's two addresses. */
export const prerenderedHome: PrerenderedPage = PRERENDERED_PATHS[0]

/** Every prerendered address, English and Czech. */
export const PRERENDERED_ADDRESSES: ReadonlyArray<string> =
  PRERENDERED_PATHS.flatMap(({ en, cs }) => [en, cs])
