// The head of `/cs/pudorys-bytu-online` (owner, 2026-12-17) and its schema.org data. No `FAQPage`:
// Google has shown no FAQ results since 7 May 2026. Czech only.
import { siteUrl } from '#/lib/site'

export const FLOOR_PLAN_ROUTE = '/floor-plan-online'
export const FLOOR_PLAN_ADDRESS = '/cs/pudorys-bytu-online'

export const PAGE_TITLE =
  'Půdorys bytu online zdarma: 2+kk, 3+1 i panelák · moveinly'
export const PAGE_DESCRIPTION =
  'Nakreslete si půdorys bytu online a zdarma: podle plochy ze smlouvy, podle plánu od developera, nebo od nuly. S ukázkami 2+kk a 3+1 a postupem měření.'
export const PAGE_HEADING =
  'Půdorys bytu online: nakreslete si svůj byt v měřítku'

export function floorPlanStructuredData(origin: string) {
  const url = siteUrl(FLOOR_PLAN_ADDRESS, origin)
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: PAGE_HEADING.replace(' ', ' '),
        description: PAGE_DESCRIPTION,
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
          { '@type': 'ListItem', position: 2, name: 'Půdorys bytu online' },
        ],
      },
    ],
  }
}
