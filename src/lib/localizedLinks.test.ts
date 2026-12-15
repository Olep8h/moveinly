import { describe, expect, it } from 'vitest'

import { localizeHref, localizeUrl } from '#/paraglide/runtime'
import { PRERENDERED_PATHS } from './prerendered'

// A link inside the site goes straight to a page's one address: "/cs/" answers with a redirect to
// "/cs", the address the canonical tag and the sitemap name.
describe('links to the public pages in each language', () => {
  it.each(PRERENDERED_PATHS)(
    'lead to the address itself: $en and $cs',
    ({ en, cs }) => {
      // The language switcher's links.
      expect(localizeHref(en, { locale: 'en' })).toBe(en)
      expect(localizeHref(en, { locale: 'cs' })).toBe(cs)
      // The router's links (`rewrite.output` in src/router.tsx), the logo's among them.
      const url = new URL(en, 'https://moveinly.app')
      expect(localizeUrl(url, { locale: 'cs' }).pathname).toBe(cs)
    },
  )

  it('keep the query and the hash', () => {
    expect(localizeHref('/?a=1#top', { locale: 'cs' })).toBe('/cs?a=1#top')
  })
})
