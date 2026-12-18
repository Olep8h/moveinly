// The head of `/cs/vejde-se-nabytek` and its schema.org data (the text accepted by the owner,
// 2026-12-17). Czech only.
import { guideStructuredData } from '#/features/guides/guideData'

export const FURNITURE_FIT_ROUTE = '/will-it-fit'
export const FURNITURE_FIT_ADDRESS = '/cs/vejde-se-nabytek'

export const PAGE_TITLE =
  'Vejde se nábytek do bytu? Rozměry a průchody · moveinly'
export const PAGE_DESCRIPTION =
  'Jak změřit místo, kolik nechat na průchod a jak velký kus se k vám vejde. S tabulkami, příklady a pohovkou, kterou si na plánu sami posunete.'
export const PAGE_HEADING =
  'Vejde se nábytek do bytu? Zjistěte to, než ho koupíte'

export const furnitureFitStructuredData = (origin: string) =>
  guideStructuredData(
    {
      address: FURNITURE_FIT_ADDRESS,
      heading: PAGE_HEADING,
      description: PAGE_DESCRIPTION,
      crumb: 'Vejde se nábytek do bytu?',
    },
    origin,
  )
