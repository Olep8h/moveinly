// The editor's first-run tour (first users' feedback, slice 3.6).
import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

test.use({ account: 'signed-in' })

/** The account has not seen the tour; resolves to what the page tells it. */
async function newAccount(page: Page) {
  const told: unknown[] = []
  let tourSeen = false
  await page.route('**/api/account/getting-started', (route) => {
    if (route.request().method() === 'PUT') {
      told.push(route.request().postDataJSON())
      tourSeen = true
    }
    return route.fulfill({
      json: {
        status: 'ok',
        dismissed: false,
        choseFromCatalogue: false,
        tourSeen,
      },
    })
  })
  return told
}
const tour = (page: Page) => page.getByTestId('editor-tour')

test('opens once, walks four things by the keyboard, and does not come back', async ({
  page,
}) => {
  const told = await newAccount(page)
  await page.goto('/editor')
  await expect(tour(page)).toContainText('1 of 4')
  const card = page.getByRole('dialog', { name: 'Draw your rooms here' })
  await expect(card.getByRole('button', { name: 'Next' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(tour(page)).toContainText('Exact lengths: just type them')
  await expect(
    page.getByRole('button', { name: 'Wall', exact: true }),
  ).toHaveAttribute('data-tour-current', '')
  await page.keyboard.press('Enter')
  await expect(tour(page)).toContainText('Furniture in real sizes')
  await tour(page).getByRole('button', { name: 'Back' }).click()
  await expect(tour(page)).toContainText('2 of 4')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(tour(page)).toContainText('Everything else is here')
  expect(told).toEqual([])
  await tour(page).getByRole('button', { name: 'Done' }).click()
  await expect(tour(page)).toHaveCount(0)
  await expect(page.getByTestId('editor-canvas')).toBeFocused()
  await expect.poll(() => told).toEqual([{ tourSeen: true }])

  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(page.getByTestId('save-status')).toBeVisible()
  await expect(tour(page)).toHaveCount(0)
  // Again, from the list of keys.
  await page.keyboard.press('?')
  await page.getByRole('button', { name: 'Show the tour again' }).click()
  await expect(tour(page)).toContainText('1 of 4')
  await page.keyboard.press('Escape')
  await expect(tour(page)).toHaveCount(0)
})

test('over a new box it speaks first, then "Divide it with walls"', async ({
  page,
}) => {
  await newAccount(page)
  await page.goto('/projects/new?start=size')
  await page.getByRole('textbox', { name: 'Area' }).fill('54')
  await page.getByRole('button', { name: 'Continue to the plan' }).click()
  await expect(tour(page)).toBeVisible()
  await expect(page.getByTestId('divide-guide')).toHaveCount(0)
  await tour(page).getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByTestId('divide-guide')).toBeVisible()
})

test('stays away when the account cannot be asked', async ({ page }) => {
  await page.route('**/api/account/getting-started', (route) =>
    route.fulfill({ status: 503, json: { status: 'unavailable' } }),
  )
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Getting started/ }),
  ).toBeVisible()
  await expect(tour(page)).toHaveCount(0)
})
