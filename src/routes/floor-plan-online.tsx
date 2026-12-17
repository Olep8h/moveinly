import { createFileRoute } from '@tanstack/react-router'
import { FloorPlanPage } from '#/features/floorPlanPage/components/FloorPlanPage'
import {
  FLOOR_PLAN_ROUTE,
  PAGE_DESCRIPTION,
  PAGE_TITLE,
  floorPlanStructuredData,
} from '#/features/floorPlanPage/pageHead'
import { jsonLdText } from '#/features/home/structuredData'
import { isMissingIn } from '#/lib/pageAddresses'
import { seoHead } from '#/lib/seo'
import { appOrigin } from '#/lib/site'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

// Prerendered (`prerendered.ts`), Czech only, at its own address `/cs/pudorys-bytu-online`. In
// English the root route answers "not found" before this.
export const Route = createFileRoute('/floor-plan-online')({
  head: () => {
    if (isMissingIn(FLOOR_PLAN_ROUTE, getLocale())) return {}
    const seo = seoHead({
      path: FLOOR_PLAN_ROUTE,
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
          children: jsonLdText(floorPlanStructuredData(appOrigin())),
        },
      ],
    }
  },
  component: FloorPlanPage,
})
