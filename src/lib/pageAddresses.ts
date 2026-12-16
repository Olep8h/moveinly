// A public page's own address in each language (`prerendered.ts`) over Paraglide's "/cs" prefix,
// which every other address keeps. Paraglide's `urlPatterns` would do the same, but they bring the
// URLPattern polyfill to every page: 7.8 KB (gzip) more on the home page, measured 2026-12-15.
import { deLocalizeUrl, localizeHref, localizeUrl } from '#/paraglide/runtime'
import { PRERENDERED_PATHS, prerenderedHome } from './prerendered'
import type { PageLocale, PrerenderedPage } from './prerendered'

type Pages = ReadonlyArray<PrerenderedPage>

const withPath = (url: URL, pathname: string): URL => {
  const moved = new URL(url)
  moved.pathname = pathname
  return moved
}

const pageOfRoute = (route: string, pages: Pages) =>
  pages.find((page) => page.route === route)

/** The address a visitor asked for, as the route that answers it (the router's `rewrite.input`). */
export function toRouteUrl(url: URL, pages: Pages = PRERENDERED_PATHS): URL {
  const page = pages.find(
    ({ en, cs }) => url.pathname === en || url.pathname === cs,
  )
  return page ? withPath(url, page.route) : deLocalizeUrl(url)
}

/** A route's address in `locale` (the router's `rewrite.output`). */
export function toPublicUrl(
  url: URL,
  locale: PageLocale,
  pages: Pages = PRERENDERED_PATHS,
): URL {
  const address = pageOfRoute(url.pathname, pages)?.[locale]
  return address ? withPath(url, address) : localizeUrl(url, { locale })
}

/** Whether `route` is a public page that has no version in `locale`. */
export function isMissingIn(
  route: string,
  locale: PageLocale,
  pages: Pages = PRERENDERED_PATHS,
): boolean {
  const page = pageOfRoute(route, pages)
  return page !== undefined && page[locale] === undefined
}

/** Where the language switch leads from `route`: the same page, or the home page of a language it does not have. */
export function hrefIn(
  route: string,
  locale: PageLocale,
  pages: Pages = PRERENDERED_PATHS,
): string {
  if (isMissingIn(route, locale, pages)) return prerenderedHome[locale]
  return pageOfRoute(route, pages)?.[locale] ?? localizeHref(route, { locale })
}
