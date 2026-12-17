import { expect, test } from '../fixtures'
import { comesAlive } from '../support/visit'

// Run by the phone projects only: the button at the bottom of `/cs/pudorys-bytu-online` (owner, 2026-12-17).
test('the button at the bottom leads back to the trial and is away while one sees it', async ({
  page,
}) => {
  await page.goto('/cs/pudorys-bytu-online')
  await comesAlive(page)
  const area = page.getByLabel('Plocha v m²')
  const button = page.getByRole('link', { name: 'Nakreslit svůj byt' })
  await expect(area).toBeInViewport()
  await expect(button).toBeHidden()

  await page
    .getByRole('heading', { name: 'Časté otázky' })
    .scrollIntoViewIfNeeded()
  await expect(button).toBeInViewport({ ratio: 1 })

  await button.click()
  await expect(area).toBeInViewport()
  await expect(button).toBeHidden()

  // At the page's end it stands under the last links, not over them.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(button).toBeInViewport({ ratio: 1 })
  const last = await page
    .getByRole('link', { name: 'Podmínky' })
    .last()
    .boundingBox()
  const bar = await page.getByTestId('draw-mine-bar').boundingBox()
  expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0)
})
