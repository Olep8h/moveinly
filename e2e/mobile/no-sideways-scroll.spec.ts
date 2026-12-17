import { expect, test } from '../fixtures'

// Run by the phone projects only (`pixel7`, `iphone13`): a public page never scrolls sideways on a phone.
for (const path of [
  '/',
  '/cs',
  '/cs/pudorys-bytu-online',
  '/account',
  '/style',
])
  test(`${path} does not scroll sideways on a phone`, async ({ page }) => {
    await page.goto(path)
    await expect(page.locator('header').first()).toBeVisible()
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
