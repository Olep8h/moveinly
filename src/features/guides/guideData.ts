import { siteUrl } from '#/lib/site'

/**
 * A Czech guide's schema.org data: the page and its crumbs. No `FAQPage`: Google has shown no FAQ
 * results since 7 May 2026; no `Article`: there is no author to name.
 */
export function guideStructuredData(
  guide: {
    address: string
    heading: string
    description: string
    crumb: string
  },
  origin: string,
) {
  const url = siteUrl(guide.address, origin)
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: guide.heading.replaceAll('\u00a0', ' '),
        description: guide.description,
        inLanguage: 'cs',
        // Both are described on the home page (`homeStructuredData`).
        isPartOf: { '@id': siteUrl('/#website', origin) },
        publisher: { '@id': siteUrl('/#organization', origin) },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'moveinly',
            item: siteUrl('/cs', origin),
          },
          { '@type': 'ListItem', position: 2, name: guide.crumb },
        ],
      },
    ],
  }
}
