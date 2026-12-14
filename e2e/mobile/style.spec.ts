import { expect, test } from '../fixtures'

// The style quiz on a phone (mobile audit, finding 5; owner's answer 10): a round is 2 x 2, and a
// magnifier shows a photo whole and large, where it can be picked too.
test('a round is two by two, and a photo can be seen larger and picked there', async ({
  page,
}) => {
  await page.goto('/style')
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByRole('status')).toContainText('Round 1 of 8')
  // Round 2, as asked: the first one picked, then on.
  await page.getByRole('checkbox').first().check()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('status')).toContainText('Round 2 of 8')

  const photos = page.getByRole('checkbox')
  await expect(photos).toHaveCount(4)
  const boxes = await page.locator('fieldset label').evaluateAll((labels) =>
    labels.map((label) => {
      const box = label.getBoundingClientRect()
      return {
        x: Math.round(box.x),
        y: Math.round(box.y),
        w: box.width,
        h: box.height,
      }
    }),
  )
  // Two rows of two square photos.
  expect(new Set(boxes.map((box) => box.y)).size).toBe(2)
  expect(new Set(boxes.map((box) => box.x)).size).toBe(2)
  for (const box of boxes) expect(Math.abs(box.w - box.h)).toBeLessThan(2)
  // "Next" is on the first screen.
  await expect(page.getByRole('button', { name: 'Next' })).toBeInViewport()

  const zoom = page.getByRole('button', { name: /^Show larger: / }).nth(2)
  await zoom.tap()
  const large = page.getByRole('dialog')
  await expect(large).toBeVisible()
  await expect(large.locator('img')).toBeVisible()
  await large.getByRole('button', { name: 'Pick this one' }).tap()
  await expect(large).toBeHidden()
  await expect(photos.nth(2)).toBeChecked()
  // The focus is back on the magnifier that opened it.
  await expect(zoom).toBeFocused()
})
