import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

// The funnel's events (milestone "first users", Task 8): each step reaches `/api/events` once,
// by name only. `trackedEvents` (e2e/fixtures.ts) holds what the pages sent.

/** How many times each name was sent. */
const counts = (events: string[]) => {
  const result: Record<string, number> = {}
  for (const name of events) result[name] = (result[name] ?? 0) + 1
  return result
}

async function openEditorWithRoom(page: Page) {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(page).toHaveURL(/\/projects\//)
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(x - 200, y - 150)
  await page.mouse.down()
  await page.mouse.move(x + 200, y + 150, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
}

const furniture = (page: Page) =>
  page.getByRole('tabpanel', { name: 'Furniture', exact: true })

test.describe('signed in', () => {
  test.use({ account: 'signed-in' })

  test("the editor's steps are each sent once, with the visit", async ({
    page,
    trackedEvents,
  }) => {
    await openEditorWithRoom(page)
    // Two sofas: the second is no new step.
    await furniture(page)
      .getByRole('button', { name: 'Sofa', exact: true })
      .click()
    await furniture(page)
      .getByRole('button', { name: 'Sofa', exact: true })
      .click()
    // The shopping list, opened twice.
    for (let time = 0; time < 2; time++) {
      await page.getByTestId('shopping-open').click()
      const list = page.getByRole('dialog', { name: 'Shopping list' })
      await expect(list).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(list).toBeHidden()
    }
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export to file' }).click()
    await download

    await expect
      .poll(() => counts(trackedEvents))
      .toEqual({
        returned: 1,
        project_created: 1,
        room_drawn: 1,
        item_added: 1,
        shopping_list_opened: 1,
        project_exported: 1,
      })
  })

  test('a product added by link, and its shop opened', async ({
    page,
    context,
    trackedEvents,
  }) => {
    await context.route('https://shop.example/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>Shop</title>' }),
    )
    await page.goto('/editor')
    await expect(page.locator('canvas').first()).toBeVisible()
    await furniture(page)
      .getByRole('button', { name: 'Sofa', exact: true })
      .click()
    const panel = page.getByRole('region', { name: 'Item' })
    await panel.getByTestId('item-add-product').click()
    const form = page.getByRole('dialog', { name: /product/i })
    await form.getByLabel('Link to the shop').fill('https://shop.example/kivik')
    await form.getByLabel('Name').fill('KIVIK sofa')
    await form.getByTestId('product-submit').click()
    await expect(form).toBeHidden()
    await expect.poll(() => trackedEvents).toContain('product_added_by_link')

    // Twice in one day: the second is not sent again.
    for (let time = 0; time < 2; time++) {
      const popup = page.waitForEvent('popup')
      await panel.getByRole('link', { name: 'Open in the shop' }).click()
      await (await popup).close()
    }
    await expect
      .poll(() => counts(trackedEvents))
      .toMatchObject({ product_added_by_link: 1, shop_opened: 1 })
  })

  test('a signed-in visit is counted once per tab', async ({
    page,
    context,
    trackedEvents,
  }) => {
    await page.goto('/projects')
    await expect.poll(() => trackedEvents).toEqual(['returned'])
    await page.goto('/catalog')
    // The catalogue settles its own address after it loads; leaving before that aborts the next page.
    await expect(
      page.getByRole('heading', { name: 'Sofa', level: 1 }),
    ).toBeVisible()
    await page.goto('/account')
    await expect(page.getByText('You are signed in as')).toBeVisible()
    expect(trackedEvents).toEqual(['returned'])
    // Another tab is another visit (the server keeps one a day).
    const other = await context.newPage()
    await other.goto('/projects')
    await expect.poll(() => trackedEvents).toEqual(['returned', 'returned'])
  })
})

test.describe('3D', () => {
  test.use({ account: 'signed-in' })
  // As in view3d.spec.ts: no WebGL for headless Firefox on the CI runner.
  test.skip(
    ({ browserName }) => browserName === 'firefox' && Boolean(process.env.CI),
    'no WebGL for headless Firefox on the CI runner',
  )

  test('opening the 3D view is sent once', async ({ page, trackedEvents }) => {
    await page.goto('/editor')
    await expect(page.locator('canvas').first()).toBeVisible()
    await expect(page).toHaveURL(/\/projects\//)
    const view = page.getByRole('group', { name: 'View' })
    for (let time = 0; time < 2; time++) {
      await view.getByRole('button', { name: '3D' }).click()
      await expect(page.getByText('Nothing to show yet.')).toBeVisible()
      await view.getByRole('button', { name: 'Plan' }).click()
    }
    await expect
      .poll(() => counts(trackedEvents))
      .toMatchObject({ view_3d_opened: 1 })
  })
})

test('a guest sends no event', async ({ page, trackedEvents }) => {
  await page.goto('/account')
  await expect(page.getByLabel('E-mail')).toBeVisible()
  await page.goto('/catalog')
  await expect(
    page.getByRole('link', { name: /sign in/i }).first(),
  ).toBeVisible()
  await page.goto('/style')
  await expect(page.locator('main')).toBeVisible()
  expect(trackedEvents).toEqual([])
})
