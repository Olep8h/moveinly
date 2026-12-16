// What the Worker answers before the app (`src/server.ts`): the move from an old address to the
// site's one address (owner, 2026-12-10), robots.txt and the sitemap. Pure: the settings come in.
import { PRERENDERED_PATHS, addressesOf, alternatesOf } from '#/lib/prerendered'
import type { PrerenderedPage } from '#/lib/prerendered'
import { siteUrl } from '#/lib/site'
import type { SiteSettings } from './site'

/** The app's own requests: on a legacy host they still work until `legacyApiUntil`. */
const APP_REQUEST_PREFIXES = ['/api/', '/_serverFn/']

/** Whether the app itself asks (its API, a server function), not a person for a page. */
export const isAppRequest = (pathname: string): boolean =>
  APP_REQUEST_PREFIXES.some((prefix) => pathname.startsWith(prefix))

/** A browser keeps a 301 as long as it likes; a day is enough to save the round trips. */
const REDIRECT_CACHE = 'public, max-age=86400'

/**
 * For a request to a legacy host: a 301 to the same path and query on the site's address. Pages
 * move at once; the app's own requests keep being answered here until `legacyApiUntil`, so a tab
 * opened before the move can still send what it holds. Null: the request is for this host.
 */
export function legacyRedirect(
  url: URL,
  settings: SiteSettings,
  now: number,
): Response | null {
  if (!settings.legacyHosts.has(url.host.toLowerCase())) return null
  if (
    isAppRequest(url.pathname) &&
    settings.legacyApiUntil !== null &&
    now < settings.legacyApiUntil
  )
    return null
  return new Response(null, {
    status: 301,
    headers: {
      location: siteUrl(url.pathname + url.search, settings.appOrigin),
      'cache-control': REDIRECT_CACHE,
    },
  })
}

/** robots.txt: production lets search engines in (and names the sitemap); any other site keeps them out. */
export function robotsTxt(settings: SiteSettings): string {
  if (!settings.indexing) return 'User-agent: *\nDisallow: /\n'
  return [
    'User-agent: *',
    ...APP_REQUEST_PREFIXES.map((prefix) => `Disallow: ${prefix}`),
    '',
    `Sitemap: ${siteUrl('/sitemap.xml', settings.appOrigin)}`,
    '',
  ].join('\n')
}

/** The sitemap: the pages that are the same for everyone, each with its other language, if it has one. */
export function sitemapXml(
  settings: SiteSettings,
  pages: ReadonlyArray<PrerenderedPage> = PRERENDERED_PATHS,
): string {
  const urls = pages.flatMap((page) => {
    const alternates = alternatesOf(page).map(
      ({ hrefLang, path }) =>
        `<xhtml:link rel="alternate" hreflang="${hrefLang}" href="${siteUrl(path, settings.appOrigin)}"/>`,
    )
    return addressesOf([page]).map(
      (path) =>
        `<url><loc>${siteUrl(path, settings.appOrigin)}</loc>${alternates.join('')}</url>`,
    )
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

/** robots.txt or the sitemap for a GET or HEAD of either; null for anything else. */
export function siteFile(
  request: Request,
  settings: SiteSettings,
): Response | null {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  const { pathname } = new URL(request.url)
  const file =
    pathname === '/robots.txt'
      ? { body: robotsTxt(settings), type: 'text/plain; charset=utf-8' }
      : pathname === '/sitemap.xml' && settings.indexing
        ? { body: sitemapXml(settings), type: 'application/xml; charset=utf-8' }
        : null
  if (!file) return null
  return new Response(request.method === 'HEAD' ? null : file.body, {
    headers: {
      'content-type': file.type,
      'cache-control': 'public, max-age=3600',
    },
  })
}

/**
 * The app's own screens (owner, 2026-12-11): useful only to someone working in them, so search
 * engines are asked to leave them out. Each is the first part of the address, after `/cs`.
 */
const APP_SCREENS = new Set([
  'editor',
  'account',
  'projects',
  'admin',
  'style',
  'catalog',
])

/** Whether `pathname` is one of the app's screens (or under one), in either language. */
export function isAppScreen(pathname: string): boolean {
  const [first = '', second = ''] = pathname
    .toLowerCase()
    .split('/')
    .filter(Boolean)
  return APP_SCREENS.has(first === 'cs' ? second : first)
}

/**
 * The header that keeps a page out of search results: on every answer of a site that is not
 * indexed (the preview), and on the app's screens everywhere. robots.txt does not shut them out,
 * or a search engine would never read the header.
 */
export function withIndexing(
  response: Response,
  pathname: string,
  settings: SiteSettings,
): Response {
  if (settings.indexing && !isAppScreen(pathname)) return response
  const marked = new Response(response.body, response)
  marked.headers.set('x-robots-tag', 'noindex, nofollow')
  return marked
}
