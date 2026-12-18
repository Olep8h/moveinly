// The head of `/cs/navrh-interieru-online` and its schema.org data (brief
// `docs/plans/2026-12-18-seo-page-navrh-interieru-online.md`). Czech only.
import { guideStructuredData } from '#/features/guides/guideData'

export const INTERIOR_DESIGN_ROUTE = '/interior-design-online'
export const INTERIOR_DESIGN_ADDRESS = '/cs/navrh-interieru-online'

export const PAGE_TITLE =
  'Návrh interiéru online zdarma: byt, nábytek i 3D · moveinly'
export const PAGE_DESCRIPTION =
  'Navrhněte si interiér bytu online a zdarma: půdorys, nábytek ve skutečných rozměrech, zboží z obchodů, rozpočet a 3D. Plán z obrázku přečte AI (beta).'
export const PAGE_HEADING =
  'Návrh interiéru online: zařiďte byt dřív, než nakoupíte'

export const interiorDesignStructuredData = (origin: string) =>
  guideStructuredData(
    {
      address: INTERIOR_DESIGN_ADDRESS,
      heading: PAGE_HEADING,
      description: PAGE_DESCRIPTION,
      crumb: 'Návrh interiéru online',
    },
    origin,
  )
