import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

// Motion M1 (`docs/DESIGN.md`, "Motion"). The suite runs with reduced motion; these tests turn it
// off where the movement itself is what they check, and check that reduced motion shows the end.
test.use({ account: 'signed-in' })

const list = (page: Page) => page.getByRole('dialog', { name: 'Shopping list' })
const form = (page: Page) => page.getByRole('dialog', { name: /product/i })

/** Adds a product with no item from the shopping list, and closes the list. */
async function addProduct(page: Page, name: string, price: string) {
  await page.getByTestId('shopping-open').click()
  await list(page).getByTestId('shopping-add').click()
  await form(page).getByLabel('Name').fill(name)
  await form(page).getByLabel('Price').fill(price)
  await form(page).getByLabel('Currency').selectOption('EUR')
  await form(page).getByTestId('product-submit').click()
  await expect(list(page).getByText(name)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(list(page)).toBeHidden()
}

/** The header's sum, read on every frame for `ms`. */
async function sumsOverTime(page: Page, ms: number): Promise<string[]> {
  return page.evaluate(async (duration) => {
    const button = document.querySelector('[data-testid="shopping-open"]')
    const seen: string[] = []
    const end = performance.now() + duration
    while (performance.now() < end) {
      seen.push(button?.textContent ?? '')
      await new Promise(requestAnimationFrame)
    }
    return seen
  }, ms)
}

test('the header’s sum rolls to the new value, and shows it at once under reduced motion (A4)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await addProduct(page, 'Light bulbs', '4.5')
  await expect(page.getByTestId('shopping-open')).toContainText('€4.50')

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.getByTestId('shopping-open').click()
  await list(page).getByTestId('shopping-add').click()
  await form(page).getByLabel('Name').fill('Lamp')
  await form(page).getByLabel('Price').fill('100')
  await form(page).getByLabel('Currency').selectOption('EUR')
  const watching = sumsOverTime(page, 900)
  await form(page).getByTestId('product-submit').click()
  const seen = await watching
  const between = seen.filter(
    (text) => text.includes('€') && !/€4\.50|€104\.50/.test(text),
  )
  expect(between.length, seen.join(' | ')).toBeGreaterThan(2)
  await expect(page.getByTestId('shopping-open')).toContainText('€104.50')

  await page.keyboard.press('Escape')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByTestId('shopping-open').click()
  await list(page).getByTestId('shopping-add').click()
  await form(page).getByLabel('Name').fill('Rug')
  await form(page).getByLabel('Price').fill('10')
  await form(page).getByLabel('Currency').selectOption('EUR')
  const watchingReduced = sumsOverTime(page, 500)
  await form(page).getByTestId('product-submit').click()
  const seenReduced = await watchingReduced
  expect(
    seenReduced.filter(
      (text) => text.includes('€') && !/€104\.50|€114\.50/.test(text),
    ),
  ).toEqual([])
  await expect(page.getByTestId('shopping-open')).toContainText('€114.50')
})
