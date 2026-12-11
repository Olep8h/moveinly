// What a public page tells search engines and link previews (owner, 2026-12-10): its one address
// (canonical), the same page in the other language (hreflang), and a text-only Open Graph card.
// No `og:image` yet: a picture for it is a task of its own.
import { PRERENDERED_PATHS } from './prerendered'
import { appOrigin, siteUrl } from './site'

type Locale = 'en' | 'cs'

const OG_LOCALES: Record<Locale, string> = { en: 'en_US', cs: 'cs_CZ' }
const SITE_NAME = 'moveinly'

export interface PageSeo {
  /** The page's English address, one of `PRERENDERED_PATHS`. */
  path: string
  locale: Locale
  /** The page's title as a preview shows it. */
  title: string
  description: string
}

/** The `meta` and `links` of a page's head for `page`, on `origin` (the build's site by default). */
export function seoHead(page: PageSeo, origin: string = appOrigin()) {
  const pair = PRERENDERED_PATHS.find(({ en }) => en === page.path)
  if (!pair) throw new Error(`Not a public page: ${page.path}`)
  const urlIn = (locale: Locale) => siteUrl(pair[locale], origin)
  const other: Locale = page.locale === 'en' ? 'cs' : 'en'
  return {
    meta: [
      { name: 'description', content: page.description },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:title', content: page.title },
      { property: 'og:description', content: page.description },
      { property: 'og:url', content: urlIn(page.locale) },
      { property: 'og:locale', content: OG_LOCALES[page.locale] },
      { property: 'og:locale:alternate', content: OG_LOCALES[other] },
    ],
    links: [
      { rel: 'canonical', href: urlIn(page.locale) },
      { rel: 'alternate', hrefLang: 'en', href: urlIn('en') },
      { rel: 'alternate', hrefLang: 'cs', href: urlIn('cs') },
      { rel: 'alternate', hrefLang: 'x-default', href: urlIn('en') },
    ],
  }
}
