import { createFileRoute } from '@tanstack/react-router'
import { FurnitureFitPage } from '#/features/furnitureFitPage/components/FurnitureFitPage'
import {
  FURNITURE_FIT_ROUTE,
  PAGE_DESCRIPTION,
  PAGE_TITLE,
  furnitureFitStructuredData,
} from '#/features/furnitureFitPage/pageHead'
import { jsonLdText } from '#/features/home/structuredData'
import { isMissingIn } from '#/lib/pageAddresses'
import { seoHead } from '#/lib/seo'
import { appOrigin } from '#/lib/site'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

// Prerendered (`prerendered.ts`), Czech only, at its own address `/cs/vejde-se-nabytek`. In
// English the root route answers "not found" before this.
export const Route = createFileRoute('/will-it-fit')({
  head: () => {
    if (isMissingIn(FURNITURE_FIT_ROUTE, getLocale())) return {}
    const seo = seoHead({
      path: FURNITURE_FIT_ROUTE,
      locale: getLocale(),
      title: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      imageAlt: m.og_image_alt(),
    })
    return {
      meta: [{ title: PAGE_TITLE }, ...seo.meta],
      links: seo.links,
      scripts: [
        {
          type: 'application/ld+json',
          children: jsonLdText(furnitureFitStructuredData(appOrigin())),
        },
      ],
    }
  },
  component: FurnitureFitPage,
})
