import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

/**
 * Every skeleton is the shared one (`Skeleton`, the `.skeleton` shimmer), and none reaches out of
 * the box that holds it.
 */

test.use({ account: 'signed-in' })

/** Each skeleton block that pokes out of its loading state's box, by its outline. */
async function skeletonsOutsideTheirBox(page: Page) {
  return page.evaluate(() => {
    const outside: string[] = []
    for (const block of document.querySelectorAll<HTMLElement>('.skeleton')) {
      const holder = block.closest('[aria-busy="true"], [data-skeleton-box]')
      if (!holder) continue
      const inner = block.getBoundingClientRect()
      const outer = holder.getBoundingClientRect()
      if (inner.width === 0 || outer.width === 0) continue
      if (
        inner.left < outer.left - 0.5 ||
        inner.right > outer.right + 0.5 ||
        inner.top < outer.top - 0.5 ||
        inner.bottom > outer.bottom + 0.5
      )
        outside.push(block.className)
    }
    return outside
  })
}

test('the product view loads with the shared shimmer', async ({ page }) => {
  await page.route('**/api/catalogue/market', (route) =>
    route.fulfill({
      json: { status: 'ok', market: null, visitorMarket: 'cz' },
    }),
  )
  await page.route('**/api/catalogue', (route) =>
    route.fulfill({
      json: { status: 'ok', market: 'cz', results: [], nextCursor: null },
    }),
  )
  // The product never answers in this test.
  await page.route('**/api/catalogue/product**', () => undefined)
  await page.goto('/catalog?product=bonami-cz:arlo')
  const sheet = page.getByRole('dialog')
  await expect(sheet.locator('[data-product-view]')).toBeVisible()
  await expect(sheet.locator('[data-product-view] .skeleton')).toHaveCount(3)
  expect(await skeletonsOutsideTheirBox(page)).toEqual([])
})

test('the skeletons of /projects and the editor stay inside their boxes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  // Nothing answers: everything stays loading.
  await page.route('**/api/account/getting-started', () => undefined)
  await page.route('**/_serverFn/**', () => undefined)
  await page.goto('/projects')
  await expect(page.getByTestId('getting-started-skeleton')).toHaveCount(1)
  await expect(page.locator('.skeleton').first()).toBeVisible()
  expect(await skeletonsOutsideTheirBox(page)).toEqual([])

  await page.goto('/editor')
  await expect(page.locator('.skeleton').first()).toBeVisible()
  expect(await skeletonsOutsideTheirBox(page)).toEqual([])
})
