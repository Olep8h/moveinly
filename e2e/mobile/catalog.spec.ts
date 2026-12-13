import { expect, test } from '../fixtures'
import { answerProducts, productDetail } from '../support/catalogueProduct'
import { hasTouchArea } from '../support/touchTarget'
import type { Page } from '@playwright/test'

// `/catalog` on a phone (mobile audit, findings 6 and 16): the sheets' close buttons can be hit
// across 44 px. (Rows closer than 44 px, as the kinds' links, share the space between them.)
test.use({ account: 'signed-in' })

const card = {
  id: 'bonami-cz:arlo',
  name: 'Arlo 3-seat sofa',
  shop: 'bonami-cz',
  url: 'https://www.bonami.cz/p/arlo',
  imageUrl: null,
  price: 1899000,
  oldPrice: null,
  currency: 'CZK',
  available: true,
  kind: 'sofa',
  width: 2180,
  depth: 920,
  height: 840,
  unknownSides: [],
  tier: null,
  variantCount: 1,
  matchesStyle: false,
  affiliateUrl: 'https://www.bonami.cz/p/arlo',
}

async function answerCatalogue(page: Page) {
  await page.route('**/api/catalogue/market', (route) =>
    route.fulfill({ json: { status: 'ok', market: null } }),
  )
  await page.route('**/api/catalogue', (route) =>
    route.fulfill({
      json: { status: 'ok', market: 'cz', results: [card], nextCursor: null },
    }),
  )
  await answerProducts(page, {
    [card.id]: { product: productDetail(card), variants: [card] },
  })
}

test('the sheets close with a button a finger can hit', async ({ page }) => {
  await answerCatalogue(page)
  await page.goto('/catalog')
  await expect(page.getByTestId('catalog-row')).toHaveCount(1)

  await page.getByRole('button', { name: 'Kinds and filters' }).click()
  const filters = page.getByRole('dialog', { name: 'Kinds and filters' })
  await expect(filters).toBeVisible()
  const closeFilters = filters.getByRole('button', { name: 'Close' })
  const box = await closeFilters.boundingBox()
  if (!box) throw new Error('no close button')
  // Drawn at 32 px, at least 24 px everywhere; 44 px to a finger.
  expect(box.width).toBeGreaterThanOrEqual(24)
  expect(box.height).toBeGreaterThanOrEqual(24)
  await expect.poll(() => hasTouchArea(closeFilters)).toBe(true)
  await closeFilters.tap()
  await expect(filters).toBeHidden()

  await page.getByText('Arlo 3-seat sofa').first().click()
  const product = page.getByRole('dialog', { name: 'Product' })
  await expect(product).toBeVisible()
  const closeProduct = product.getByRole('button', { name: 'Close' })
  await expect.poll(() => hasTouchArea(closeProduct)).toBe(true)
  await closeProduct.tap()
  await expect(product).toBeHidden()
})
