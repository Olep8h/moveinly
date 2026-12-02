import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

// The list lives on the projects page of a signed-in account.
test.use({ account: 'signed-in' })

const list = (page: Page) =>
  page.getByRole('complementary', { name: 'Getting started' })

/** Answers the account's flags from memory; `fail` makes every write fail (offline). */
async function flags(
  page: Page,
  options: {
    fail?: boolean
    dismissed?: boolean
    reads?: { count: number }
  } = {},
) {
  const sent: unknown[] = []
  let stored = {
    dismissed: options.dismissed ?? false,
    choseFromCatalogue: false,
  }
  await page.route('**/api/account/getting-started', (route) => {
    const request = route.request()
    if (request.method() === 'GET') {
      if (options.reads) options.reads.count += 1
      return route.fulfill({ json: { status: 'ok', ...stored } })
    }
    sent.push(request.postDataJSON())
    if (options.fail) return route.abort('internetdisconnected')
    stored = { ...stored, ...(request.postDataJSON() as object) }
    return route.fulfill({ json: { status: 'ok', ...stored } })
  })
  return sent
}

/** Ann has a taste profile. */
async function hasTaste(page: Page) {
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
  await hasTaste(page)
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

const headerButton = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: /^Getting started/ })

test('in the editor, a button in the header opens the list, and Escape closes it', async ({
  page,
}) => {
  await flags(page)
  await page.goto('/editor')
  await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
  // The editor made the first project: one of five.
  const button = page.getByRole('button', {
    name: 'Getting started 1/5',
  })
  await expect(button).toContainText('Getting started 1/5')
  await expect(button).toHaveAttribute('title', 'Getting started, 1 of 5 done')
  await button.click()
  await expect(list(page)).toBeVisible()
  await expect(list(page).getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '1',
  )
  await expect(list(page).getByRole('link')).toContainText('Find your style')
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await expect(button).toBeFocused()
})

test('hiding the list in the editor takes the button away', async ({
  page,
}) => {
  const sent = await flags(page)
  await page.goto('/editor')
  await headerButton(page).click()
  await list(page).getByRole('button', { name: 'Hide getting started' }).click()
  await expect(list(page)).toHaveCount(0)
  await expect(headerButton(page)).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'All projects' })).toBeFocused()
  expect(sent).toEqual([{ dismissed: true }])
})

test('a hidden list has no button in the editor', async ({ page }) => {
  const reads = { count: 0 }
  await flags(page, { dismissed: true, reads })
  await page.goto('/editor')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  await expect.poll(() => reads.count).toBeGreaterThan(0)
  await page.waitForTimeout(500)
  await expect(headerButton(page)).toHaveCount(0)
})

test('in the editor, the quiz comes back to this project', async ({ page }) => {
  await flags(page)
  await page.goto('/editor')
  await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
  const path = new URL(page.url()).pathname
  await headerButton(page).click()
  const next = list(page).getByRole('link', { name: /Find your style/ })
  expect(await next.getAttribute('href')).toBe(
    `/style?next=${encodeURIComponent(path)}`,
  )
})

test('in the editor, the next step closes the list and stays in the same project', async ({
  page,
}) => {
  await flags(page)
  await hasTaste(page)
  await page.goto('/editor')
  await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
  const url = page.url()
  await headerButton(page).click()
  await list(page)
    .getByRole('button', { name: /Place a piece of furniture/ })
    .click()
  await expect(list(page)).toHaveCount(0)
  await expect(page.locator('#editor-canvas')).toBeFocused()
  expect(page.url()).toBe(url)
})

test('in the editor, a step picked while the plan is still loading sends the focus to it once it is there', async ({
  page,
}) => {
  await flags(page)
  await hasTaste(page)
  // The plan's canvas is a chunk of its own: held back until the step has been picked.
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route(
    (url) => /\/EditorCanvas[^/]*$/.test(url.pathname),
    async (route) => {
      await released
      await route.continue()
    },
  )
  await page.goto('/editor')
  await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
  await headerButton(page).click()
  await list(page)
    .getByRole('button', { name: /Place a piece of furniture/ })
    .click()
  await expect(list(page)).toHaveCount(0)
  await expect(page.locator('#editor-canvas')).toHaveCount(0)
  release()
  await expect(page.locator('#editor-canvas')).toBeFocused()
})

test('in the editor, a focus the plan was sent while loading does not take the focus from where it went meanwhile', async ({
  page,
}) => {
  await flags(page)
  await hasTaste(page)
  // The plan's canvas is a chunk of its own: held back until the name has the focus.
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route(
    (url) => /\/EditorCanvas[^/]*$/.test(url.pathname),
    async (route) => {
      await released
      await route.continue()
    },
  )
  await page.goto('/editor')
  await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
  await headerButton(page).click()
  await list(page)
    .getByRole('button', { name: /Place a piece of furniture/ })
    .click()
  await expect(list(page)).toHaveCount(0)
  const name = page.getByTestId('project-name')
  await name.focus()
  await expect(page.locator('#editor-canvas')).toHaveCount(0)
  release()
  await expect(page.locator('#editor-canvas')).toBeVisible()
  await expect(name).toBeFocused()
})

test('in the editor, the count on the button follows the plan without opening the list', async ({
  page,
}) => {
  await flags(page)
  await page.goto('/editor')
  await expect(
    page.getByRole('button', { name: 'Getting started 1/5' }),
  ).toBeVisible()
  await page
    .getByRole('region', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Add: Sofa', exact: true })
    .click()
  const button = page.getByRole('button', {
    name: 'Getting started 2/5',
  })
  await expect(button).toBeVisible()
  await expect(button).toContainText('Getting started 2/5')
})

test('in the editor, the list opens on its next step, not on Hide', async ({
  page,
}) => {
  await flags(page)
  await page.goto('/editor')
  await headerButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(list(page)).toBeVisible()
  await expect(
    list(page).getByRole('link', { name: /Find your style/ }),
  ).toBeFocused()
  await expect(
    list(page).getByRole('button', { name: 'Hide getting started' }),
  ).not.toBeFocused()
})
