import { createFileRoute } from '@tanstack/react-router'
import { InteriorDesignPage } from '#/features/interiorDesignPage/components/InteriorDesignPage'
import {
  INTERIOR_DESIGN_ROUTE,
  PAGE_DESCRIPTION,
  PAGE_TITLE,
  interiorDesignStructuredData,
} from '#/features/interiorDesignPage/pageHead'
import { jsonLdText } from '#/features/home/structuredData'
import { isMissingIn } from '#/lib/pageAddresses'
import { seoHead } from '#/lib/seo'
import { appOrigin } from '#/lib/site'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

// Prerendered (`prerendered.ts`), Czech only, at its own address `/cs/navrh-interieru-online`. In
// English the root route answers "not found" before this.
export const Route = createFileRoute('/interior-design-online')({
  head: () => {
    if (isMissingIn(INTERIOR_DESIGN_ROUTE, getLocale())) return {}
    const seo = seoHead({
      path: INTERIOR_DESIGN_ROUTE,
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
          children: jsonLdText(interiorDesignStructuredData(appOrigin())),
        },
      ],
    }
  },
  component: InteriorDesignPage,
})
