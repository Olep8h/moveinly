import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

// A page that outlived a deploy asks for files the deploy removed (`src/lib/staleChunks.ts`).
// The build's hashed files (`/assets/index-<hash>.js`) exist only in the production build,
// which is what CI runs against; the dev server serves the sources under other names.
test.skip(!process.env.CI, 'needs the production build (CI=1)')

/** Counts the times the page itself is loaded. */
function documentLoads(page: Page) {
  let loads = 0
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame())
      loads += 1
  })
  return () => loads
}

/** What the deploy in these tests adds to the entry's name. */
const NEXT = '-next'

/**
 * A deploy as the page meets it: the page's entry answers 404 for its first `brokenLoads` loads
 * (the old file is gone) and is there again from the next load on, and the server's page, which
 * the guard asks for (a `fetch`), names a new entry (`index-<hash>-next.js`) that is there.
 */
async function deployed(page: Page, path: string, brokenLoads: number) {
  const loads = documentLoads(page)
  await page.route(/\/assets\/index-[\w-]+\.js$/, async (route) => {
    const request = route.request()
    if (request.url().includes(NEXT))
      return route.fulfill({
        response: await route.fetch({ url: request.url().replace(NEXT, '') }),
      })
    return request.resourceType() !== 'fetch' && loads() <= brokenLoads
      ? route.fulfill({ status: 404, contentType: 'text/html', body: 'gone' })
      : route.continue()
  })
  await page.route(
    (url) => url.pathname === path,
    async (route) => {
      if (route.request().resourceType() !== 'fetch') return route.continue()
      const response = await route.fetch()
      const body = (await response.text()).replace(
        /(\/assets\/index-[\w-]+)\.js/g,
        `$1${NEXT}.js`,
      )
      return route.fulfill({ response, body })
    },
  )
  return loads
}

test('a page whose files a deploy removed reloads once and works', async ({
  page,
}) => {
  const loads = await deployed(page, '/projects', 1)
  await page.goto('/projects')
  await expect.poll(loads).toBe(2)
  // The server's HTML shows the page either way; only a page whose code runs opens the dialog
  // (a click before the code has started does nothing, so it is tried until it works).
  const dialog = page.getByRole('dialog', { name: "Tell us what's missing" })
  await expect(async () => {
    await page
      .getByRole('button', { name: "Tell us what's missing" })
      .first()
      .click()
    await expect(dialog).toBeVisible({ timeout: 1000 })
  }).toPass()
  expect(loads()).toBe(2)
})

test('a deploy that stays broken shows a line with Reload instead of reloading again and again', async ({
  page,
}) => {
  const loads = await deployed(page, '/projects', Infinity)
  await page.goto('/projects')
  const notice = page.getByRole('alert')
  await expect(notice).toContainText('moveinly has just been updated.')
  await expect(notice.getByRole('button', { name: 'Reload' })).toBeVisible()
  // Give a loop the time it would need to show itself.
  await page.waitForTimeout(1500)
  expect(loads()).toBe(2)
})

test('the line is in the page’s language', async ({ page }) => {
  await deployed(page, '/cs/projects', Infinity)
  await page.goto('/cs/projects')
  await expect(page.getByRole('alert')).toContainText(
    'moveinly se právě aktualizoval.',
  )
  await expect(
    page.getByRole('alert').getByRole('button', { name: 'Načíst znovu' }),
  ).toBeVisible()
})
