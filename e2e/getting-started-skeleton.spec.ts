import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

/**
 * "Getting started" keeps its place while it is worked out (a skeleton of its size, on the
 * projects page and as the editor's button), so it does not appear late and push the page; a list
 * this browser last heard was hidden shows no skeleton at all.
 */

test.use({ account: 'signed-in' })

/** Holds the account's getting-started flags until `release` is called. */
async function holdFlags(page: Page) {
  let release: () => void = () => {}
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/account/getting-started', async (route) => {
    await released
    await route.fulfill({
      json: { status: 'ok', dismissed: false, choseFromCatalogue: false },
    })
  })
  return release
}

test("/projects: a skeleton of the list's size until it is known", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const release = await holdFlags(page)
  await page.goto('/projects')
  const skeleton = page.getByTestId('getting-started-skeleton')
  await expect(skeleton).toHaveCount(1)
  const frame = page
    .getByRole('main')
    .locator('[aria-busy="true"]')
    .filter({ has: skeleton })
  await expect(frame).toBeVisible()
  const before = await frame.boundingBox()

  release()
  const list = page.getByRole('complementary', { name: 'Getting started' })
  await expect(list).toBeVisible()
  await expect(skeleton).toHaveCount(0)
  const after = await list.boundingBox()
  expect(after?.x).toBeCloseTo(before?.x ?? -1, 0)
  expect(after?.y).toBeCloseTo(before?.y ?? -1, 0)
  expect(after?.width).toBeCloseTo(before?.width ?? -1, 0)
  expect(after?.height).toBeCloseTo(before?.height ?? -1, 0)
})

test('/projects: no skeleton for a list this browser last heard was hidden', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'moveinly:getting-started:user-1',
      JSON.stringify({ dismissed: true, choseFromCatalogue: false }),
    )
  })
  const release = await holdFlags(page)
  await page.goto('/projects')
  await expect(
    page.getByRole('button', { name: 'Create your first project' }),
  ).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.getByTestId('getting-started-skeleton')).toHaveCount(0)
  release()
})

test('editor: the button keeps its place while the list is worked out', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const release = await holdFlags(page)
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  const skeleton = page.getByTestId('getting-started-button-skeleton')
  await expect(skeleton).toBeVisible()
  const before = await skeleton.boundingBox()

  release()
  const button = page.getByRole('button', { name: /^Getting started \d\/5$/ })
  await expect(button).toBeVisible()
  await expect(skeleton).toHaveCount(0)
  const after = await button.boundingBox()
  expect(after?.x).toBeCloseTo(before?.x ?? -1, 0)
  expect(after?.width).toBeCloseTo(before?.width ?? -1, 0)
  expect(after?.height).toBeCloseTo(before?.height ?? -1, 0)
})
