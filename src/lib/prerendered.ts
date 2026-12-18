// The pages that are the same for everyone (owner's rule: nothing from the session or the browser
// database in their first HTML). One list for the build (`pages` in vite.config.ts makes a file of
// each address), the Worker (it serves these files itself, so it can move a legacy host's visitors:
// `assets.run_worker_first` in wrangler.jsonc, held equal by a test), the sitemap, the pages' heads
// and the router (`pageAddresses.ts`).
//
// A page may have its own address in each language ("/cs/vejde-se-nabytek"; owner, 2026-12-15) and
// may exist in one language only. Its route never shows: giving a Czech page its English version is
// adding `en` here, with any address.

export type PageLocale = 'en' | 'cs'

export interface PrerenderedPage {
  /** The page's route in `src/routes`, what `Link` and `seoHead` name; the same in every language. */
  route: string
  /** The English address (no prefix); none while the page has no English version. */
  en?: string
  /** The Czech address (under `/cs`); none while the page has no Czech version. */
  cs?: string
}

/** The home page's two addresses. */
export const prerenderedHome = {
  route: '/',
  en: '/',
  cs: '/cs',
} satisfies PrerenderedPage

export const PRERENDERED_PATHS: ReadonlyArray<PrerenderedPage> = [
  prerenderedHome,
  { route: '/privacy', en: '/privacy', cs: '/cs/privacy' },
  { route: '/terms', en: '/terms', cs: '/cs/terms' },
  // Czech only (owner, 2026-12-17).
  { route: '/floor-plan-online', cs: '/cs/pudorys-bytu-online' },
  { route: '/will-it-fit', cs: '/cs/vejde-se-nabytek' },
  { route: '/interior-design-online', cs: '/cs/navrh-interieru-online' },
]

/** Every address of `pages`, a page's English one before its Czech one. */
export const addressesOf = (pages: ReadonlyArray<PrerenderedPage>): string[] =>
  pages.flatMap(({ en, cs }) => [en, cs].filter((path) => path !== undefined))

/** Every prerendered address, English and Czech. */
export const PRERENDERED_ADDRESSES: ReadonlyArray<string> =
  addressesOf(PRERENDERED_PATHS)

/**
 * The page's versions as `hreflang` names them, the same from each of them (search engines ignore a
 * pair that is not mutual); English for every other language. A page in one language names that one
 * alone (owner, 2026-12-17).
 */
export function alternatesOf({
  en,
  cs,
}: PrerenderedPage): Array<{ hrefLang: string; path: string }> {
  if (en === undefined)
    return cs === undefined ? [] : [{ hrefLang: 'cs', path: cs }]
  if (cs === undefined) return [{ hrefLang: 'en', path: en }]
  return [
    { hrefLang: 'en', path: en },
    { hrefLang: 'cs', path: cs },
    { hrefLang: 'x-default', path: en },
  ]
}
