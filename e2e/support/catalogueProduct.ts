import { makePlanPng } from './png'
import type { Page } from '@playwright/test'

/** The fields of a catalogue card the product view needs, as the tests' cards have them. */
interface CardLike {
  id: string
  name: string
  [field: string]: unknown
}

/** Pictures of products: a host the tests answer themselves. */
export const IMAGE_HOST = 'https://img.example'

/** A product as `GET /api/catalogue/product` sends it: the card, three pictures, a description. */
export function productDetail(card: CardLike, colour: string | null = null) {
  return {
    ...card,
    colour,
    images: [1, 2, 3].map((at) => `${IMAGE_HOST}/${card.id}-${at}.png`),
    description: `${card.name}. Solid frame, removable covers.`,
    params: [['Barva', colour ?? 'šedá']],
    tags: { style: null, secondStyle: null, palette: null, materials: [] },
    styleMatch: null,
  }
}

/**
 * Answers the product view: `products` by id (each with its variants), 404 for any other id.
 * Pictures come from `IMAGE_HOST`, answered with a small PNG. Returns the ids asked for.
 */
export async function answerProducts(
  page: Page,
  products: Record<
    string,
    { product: ReturnType<typeof productDetail>; variants: unknown[] }
  >,
) {
  const asked: string[] = []
  const png = makePlanPng(80, 60)
  await page.route(`${IMAGE_HOST}/**`, (route) =>
    route.fulfill({ contentType: 'image/png', body: png }),
  )
  await page.route('**/api/catalogue/product**', (route) => {
    const id = new URL(route.request().url()).searchParams.get('id') ?? ''
    asked.push(id)
    return Object.hasOwn(products, id)
      ? route.fulfill({ json: { status: 'ok', ...products[id] } })
      : route.fulfill({ status: 404, json: { status: 'not-found' } })
  })
  return asked
}
