import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

// The list lives on the projects page of a signed-in account.
test.use({ account: 'signed-in' })

const list = (page: Page) =>
  page.getByRole('complementary', { name: 'Getting started' })

/** Answers the account's flags from memory; `fail` makes every write fail (offline). */
async function flags(page: Page, options: { fail?: boolean } = {}) {
  const sent: unknown[] = []
  let stored = { dismissed: false, choseFromCatalogue: false }
  await page.route('**/api/account/getting-started', (route) => {
    const request = route.request()
    if (request.method() === 'GET')
      return route.fulfill({ json: { status: 'ok', ...stored } })
    sent.push(request.postDataJSON())
    if (options.fail) return route.abort('internetdisconnected')
    stored = { ...stored, ...(request.postDataJSON() as object) }
    return route.fulfill({ json: { status: 'ok', ...stored } })
  })
  return sent
}

test('a new account starts with the quiz, and its first project', async ({
  page,
}) => {
  await flags(page)
  await page.goto('/projects')
  await expect(list(page)).toBeVisible()
  await expect(list(page).getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '0',
  )
  const next = list(page).getByRole('link')
  await expect(next).toHaveCount(1)
  await expect(next).toContainText('Find your style')
  expect(await next.getAttribute('href')).toBe('/style?next=%2Fprojects')
  await expect(
    page.getByRole('button', { name: 'Create your first project' }),
  ).toBeVisible()
})

test('ticks what was done, and leads on to the next step', async ({ page }) => {
  await flags(page)
  // Ann has a taste profile.
  await page.route('**/api/taste', (route) =>
    route.fulfill({
      json: {
        status: 'ok',
        taste: {
          answers: { quizVersion: 1, picks: {} },
          profile: { quizVersion: 1, styles: {}, palettes: {}, materials: {} },
          updatedAt: Date.now(),
        },
      },
    }),
  )
  await page.goto('/projects')
  await expect(list(page).getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '1',
  )
  await expect(list(page).getByRole('listitem').first()).toHaveText(
    'Find your styledone',
  )
  const next = list(page).getByRole('link')
  await expect(next).toContainText('Create a project')
  await next.click()
  // The editor makes the first project.
  await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(page.getByTestId('save-status')).toHaveText('Saved')

  await page.getByRole('link', { name: 'All projects' }).click()
  await expect(list(page).getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '2',
  )
  await expect(list(page).getByRole('link')).toContainText(
    'Place a piece of furniture',
  )
})

test('hiding the list tells the account, and the list stays hidden', async ({
  page,
}) => {
  const sent = await flags(page)
  await page.goto('/projects')
  await list(page).getByRole('button', { name: 'Hide getting started' }).click()
  await expect(list(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'New project' })).toBeFocused()
  expect(sent).toEqual([{ dismissed: true }])
  await page.reload()
  await expect(
    page.getByRole('button', { name: 'Create your first project' }),
  ).toBeVisible()
  await expect(list(page)).toHaveCount(0)
})

test('offline, the list hides and does not come back while the page is open', async ({
  page,
}) => {
  const sent = await flags(page, { fail: true })
  await page.goto('/projects')
  await list(page).getByRole('button', { name: 'Hide getting started' }).click()
  await expect(list(page)).toHaveCount(0)
  await expect.poll(() => sent.length).toBe(1)
  // The page is looked at again: nothing brings the list back.
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await page.waitForTimeout(500)
  await expect(list(page)).toHaveCount(0)
})

test('offline, a list hidden before stays hidden', async ({ page }) => {
  await flags(page)
  await page.goto('/projects')
  await list(page).getByRole('button', { name: 'Hide getting started' }).click()
  await expect(list(page)).toHaveCount(0)
  // The next visit cannot read the account's flags.
  await page.route('**/api/account/getting-started', (route) =>
    route.request().method() === 'GET'
      ? route.abort('internetdisconnected')
      : route.fallback(),
  )
  await page.reload()
  await expect(
    page.getByRole('button', { name: 'Create your first project' }),
  ).toBeVisible()
  await expect(list(page)).toHaveCount(0)
})
