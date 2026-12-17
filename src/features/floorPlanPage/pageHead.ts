// The head of `/cs/pudorys-bytu-online` (owner, 2026-12-17) and its schema.org data. Czech only.
import { guideStructuredData } from '#/features/guides/guideData'

export const FLOOR_PLAN_ROUTE = '/floor-plan-online'
export const FLOOR_PLAN_ADDRESS = '/cs/pudorys-bytu-online'

export const PAGE_TITLE =
  'Půdorys bytu online zdarma: 2+kk, 3+1 i panelák · moveinly'
export const PAGE_DESCRIPTION =
  'Nakreslete si půdorys bytu online a zdarma: podle plochy ze smlouvy, podle plánu od developera, nebo od nuly. S ukázkami 2+kk a 3+1 a postupem měření.'
export const PAGE_HEADING =
  'Půdorys bytu online: nakreslete si svůj byt v měřítku'

export const floorPlanStructuredData = (origin: string) =>
  guideStructuredData(
    {
      address: FLOOR_PLAN_ADDRESS,
      heading: PAGE_HEADING,
      description: PAGE_DESCRIPTION,
      crumb: 'Půdorys bytu online',
    },
    origin,
  )
