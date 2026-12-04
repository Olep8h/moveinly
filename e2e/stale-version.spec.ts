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

/**
 * The page's entry answers 404 to the page for its first `brokenLoads` loads, as for a page a
 * deploy has just made stale, and is there again from the next load on. The guard's own question
 * whether the new version is whole (a `fetch`) is answered as the server has it: yes.
 */
async function entryGone(page: Page, brokenLoads: number) {
  const loads = documentLoads(page)
  await page.route(/\/assets\/index-[\w-]+\.js$/, (route) =>
    route.request().resourceType() !== 'fetch' && loads() <= brokenLoads
      ? route.fulfill({ status: 404, contentType: 'text/html', body: 'gone' })
      : route.continue(),
  )
  return loads
}

test('a page whose files a deploy removed reloads once and works', async ({
  page,
}) => {
  const loads = await entryGone(page, 1)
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
  const loads = await entryGone(page, Infinity)
  await page.goto('/projects')
  const notice = page.getByRole('alert')
  await expect(notice).toContainText('moveinly has just been updated.')
  await expect(notice.getByRole('button', { name: 'Reload' })).toBeVisible()
  // Give a loop the time it would need to show itself.
  await page.waitForTimeout(1500)
  expect(loads()).toBe(2)
})

test('the line is in the page’s language', async ({ page }) => {
  await entryGone(page, Infinity)
  await page.goto('/cs/projects')
  await expect(page.getByRole('alert')).toContainText(
    'moveinly se právě aktualizoval.',
  )
  await expect(
    page.getByRole('alert').getByRole('button', { name: 'Načíst znovu' }),
  ).toBeVisible()
})
