// What the home page tells search engines about moveinly in schema.org terms (owner, 2026-12-11):
// the organization (name, address, logo, contact) and the app itself, free to use. Google shows an
// app's rich result only with ratings or reviews, which we do not have and do not invent, so the
// app part is plain facts; the organization's logo needs nothing more.
import { CONTACT_EMAIL } from '#/features/legal/placeholders'
import { siteUrl } from '#/lib/site'

type Locale = 'en' | 'cs'

export interface HomeFacts {
  locale: Locale
  /** The home page's address in `locale`. */
  url: string
  description: string
  origin: string
}

/** The price is nothing; the currency is the one of the page's market. */
const CURRENCY: Record<Locale, string> = { en: 'EUR', cs: 'CZK' }

/** The JSON-LD of the home page: one graph with the organization and the app. */
export function homeStructuredData(facts: HomeFacts) {
  const organizationId = siteUrl('/#organization', facts.origin)
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': organizationId,
        name: 'moveinly',
        url: siteUrl('/', facts.origin),
        logo: siteUrl('/icon-512.png', facts.origin),
        email: CONTACT_EMAIL,
      },
      {
        '@type': 'SoftwareApplication',
        name: 'moveinly',
        url: facts.url,
        description: facts.description,
        inLanguage: facts.locale,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: CURRENCY[facts.locale],
        },
        publisher: { '@id': organizationId },
      },
    ],
  }
}

/** JSON for a `<script type="application/ld+json">`: nothing in it can end the script early. */
export const jsonLdText = (data: unknown): string =>
  JSON.stringify(data).replace(/</g, '\\u003c')
