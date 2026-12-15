import { describe, expect, it } from 'vitest'

import { localizeHref } from '#/paraglide/runtime'
import { hrefIn, toPublicUrl } from './pageAddresses'
import { PRERENDERED_PATHS } from './prerendered'
import type { PageLocale } from './prerendered'

// A link inside the site goes straight to a page's one address: "/cs/" answers with a redirect to
// "/cs", the address the canonical tag and the sitemap name.
describe('links to the public pages in each language', () => {
  const versions = PRERENDERED_PATHS.flatMap((page) =>
    (['en', 'cs'] as const).flatMap((locale: PageLocale) => {
      const address = page[locale]
      return address ? [{ route: page.route, locale, address }] : []
    }),
  )

  it.each(versions)(
    'lead to the address itself: $address',
    ({ route, locale, address }) => {
      // The language switcher's links.
      expect(hrefIn(route, locale)).toBe(address)
      // The router's links (`rewrite.output` in src/router.tsx), the logo's among them.
      const url = new URL(route, 'https://moveinly.app')
      expect(toPublicUrl(url, locale).pathname).toBe(address)
    },
  )

  it('keep the query and the hash', () => {
    expect(localizeHref('/?a=1#top', { locale: 'cs' })).toBe('/cs?a=1#top')
  })
})
