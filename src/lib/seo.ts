// What a public page tells search engines and link previews (owner, 2026-12-10): its one address
// (canonical), the same page in the other language, if it has one (hreflang), and an Open Graph card with the
// picture of its language (`public/og/moveinly-<locale>.png`, 1200 x 630, made by `pnpm og:images`
// from `scripts/og/ogCard.ts`; owner, 2026-12-11), also as Twitter's large card.
import { PRERENDERED_PATHS, alternatesOf } from './prerendered'
import type { PageLocale as Locale, PrerenderedPage } from './prerendered'
import { appOrigin, siteUrl } from './site'

const OG_LOCALES: Record<Locale, string> = { en: 'en_US', cs: 'cs_CZ' }
const SITE_NAME = 'moveinly'
/** The size of the pictures in `public/og/` (a test checks the files). */
export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const

/** The link preview picture of `locale`, as a path of this site. */
export const ogImagePath = (locale: Locale): string =>
  `/og/moveinly-${locale}.png`

export interface PageSeo {
  /** The page's route, one of `PRERENDERED_PATHS`. */
  path: string
  locale: Locale
  /** The page's title as a preview shows it. */
  title: string
  description: string
  /** What the preview picture shows, in the page's language. */
  imageAlt: string
}

/** The `meta` and `links` of a page's head for `page`, on `origin` (the build's site by default). */
export function seoHead(
  page: PageSeo,
  origin: string = appOrigin(),
  pages: ReadonlyArray<PrerenderedPage> = PRERENDERED_PATHS,
) {
  const versions = pages.find(({ route }) => route === page.path)
  const address = versions?.[page.locale]
  if (!versions || !address)
    throw new Error(`Not a public page in "${page.locale}": ${page.path}`)
  const other: Locale = page.locale === 'en' ? 'cs' : 'en'
  return {
    meta: [
      { name: 'description', content: page.description },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:title', content: page.title },
      { property: 'og:description', content: page.description },
      { property: 'og:url', content: siteUrl(address, origin) },
      { property: 'og:locale', content: OG_LOCALES[page.locale] },
      ...(versions[other]
        ? [{ property: 'og:locale:alternate', content: OG_LOCALES[other] }]
        : []),
      {
        property: 'og:image',
        content: siteUrl(ogImagePath(page.locale), origin),
      },
      { property: 'og:image:type', content: 'image/png' },
      { property: 'og:image:width', content: String(OG_IMAGE_SIZE.width) },
      { property: 'og:image:height', content: String(OG_IMAGE_SIZE.height) },
      { property: 'og:image:alt', content: page.imageAlt },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [
      { rel: 'canonical', href: siteUrl(address, origin) },
      ...alternatesOf(versions).map(({ hrefLang, path }) => ({
        rel: 'alternate',
        hrefLang,
        href: siteUrl(path, origin),
      })),
    ],
  }
}
