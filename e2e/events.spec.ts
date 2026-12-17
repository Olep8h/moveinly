import { expect, test } from './fixtures'
import { chooseExport } from './support/planPdf'
import { comesAlive, leavePage } from './support/visit'
import type { Page } from '@playwright/test'

// The funnel's events (milestone "first users", Task 8; visits without an account, 2026-12-16): each
// step reaches the server once, by name only, all of a visit's together as the page is left.
// `trackedEvents` and `guestVisits` (e2e/fixtures.ts) hold what the pages sent.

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

/** The session has answered; the projects' heading stands there before that. */
const visitIsNoted = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => sessionStorage.getItem('moveinly:returned')),
    )
    .not.toBeNull()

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
    await chooseExport(page, 'Export to file')
    await download

    // Nothing goes out while the person works; then everything in one request.
    expect(trackedEvents).toEqual([])
    const request = page.waitForRequest('**/api/events')
    await leavePage(page)
    expect((await request).postDataJSON()).toMatchObject({ ownerId: 'user-1' })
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

    // Twice in one day: the second is not sent again.
    for (let time = 0; time < 2; time++) {
      const popup = page.waitForEvent('popup')
      await panel.getByRole('link', { name: 'Open in the shop' }).click()
      await (await popup).close()
    }
    await leavePage(page)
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
    await visitIsNoted(page)
    await leavePage(page)
    await expect.poll(() => trackedEvents).toEqual(['returned'])
    await page.goto('/catalog')
    // The catalogue settles its own address after it loads; leaving before that aborts the next page.
    await expect(
      page.getByRole('heading', { name: 'Sofa', level: 1 }),
    ).toBeVisible()
    await page.goto('/account')
    await expect(page.getByText('You are signed in as')).toBeVisible()
    await leavePage(page)
    expect(trackedEvents).toEqual(['returned'])
    // Another tab is another visit (the server keeps one a day).
    const other = await context.newPage()
    await other.goto('/projects')
    await visitIsNoted(other)
    await leavePage(other)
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
    await leavePage(page)
    await expect
      .poll(() => counts(trackedEvents))
      .toMatchObject({ view_3d_opened: 1 })
  })
})

test('a guest is a visit: its steps, with nothing about who it is, in one request', async ({
  page,
  trackedEvents,
  guestVisits,
}) => {
  await page.goto('/cs')
  await comesAlive(page)
  await page.getByRole('link', { name: 'Začněte svým stylem' }).click()
  // Exact: until the quiz has loaded, the home page's "Začít krokem 1" is still there.
  await page.getByRole('button', { name: 'Začít', exact: true }).click()
  for (let round = 0; round < 2; round++) {
    await page.locator('main').getByRole('checkbox').first().check()
    await page.getByRole('button', { name: 'Další' }).click()
  }
  expect(guestVisits).toEqual([])
  await leavePage(page)
  await expect
    .poll(() => guestVisits)
    .toEqual([
      {
        locale: 'cs',
        steps: [
          'home_viewed',
          'cta_clicked',
          'cta_clicked:home-style',
          'quiz_started',
          'quiz_round_done',
          'quiz_round_done:1',
          'quiz_round_done:2',
        ],
      },
    ])
  // Left again with nothing new: no second request.
  await leavePage(page)
  await page.waitForTimeout(300)
  expect(guestVisits).toHaveLength(1)
  expect(trackedEvents).toEqual([])
})

test('the way to an account: a project wanted, the sign-up seen and sent', async ({
  page,
  guestVisits,
}) => {
  await page.goto('/projects')
  await page.getByRole('link', { name: 'Create account' }).click()
  await page.getByLabel('E-mail').fill('new@example.com')
  await page.getByLabel('Password').fill('long enough password')
  const sent = page.waitForRequest('**/api/auth/sign-up/email')
  await page.getByLabel('Password').press('Enter')
  await sent
  await leavePage(page)
  await expect
    .poll(() => guestVisits.flatMap(({ steps }) => steps))
    .toEqual([
      'welcome_viewed',
      'welcome_viewed:projects',
      'project_start_clicked',
      'project_start_clicked:welcome',
      'signup_viewed',
      'signup_started',
      'signup_started:email',
    ])
})

test('a page really left sends its visit, and the catalogue counts its invitation', async ({
  page,
}) => {
  // A request made while the page goes cannot be answered by a test: the page's own call is noted.
  await page.addInitScript(() => {
    navigator.sendBeacon = (url, body) => {
      const sent = sessionStorage.getItem('sent') ?? ''
      sessionStorage.setItem('sent', `${sent}${String(url)} ${String(body)}\n`)
      return true
    }
  })
  await page.goto('/catalog')
  await expect(
    page.getByRole('link', { name: /sign in/i }).first(),
  ).toBeVisible()
  await page.goto('/account')
  await expect(page.getByLabel('E-mail')).toBeVisible()
  const visit = {
    locale: 'en',
    steps: ['welcome_viewed', 'welcome_viewed:catalog'],
  }
  expect(await page.evaluate(() => sessionStorage.getItem('sent'))).toBe(
    `/api/events/guest ${JSON.stringify(visit)}\n`,
  )
})

test('the demo: touched, and brought to its end by hand', async ({
  page,
  guestVisits,
}) => {
  await page.goto('/')
  await comesAlive(page)
  const steps = page
    .getByRole('list', { name: 'Six steps' })
    .getByRole('button')
  await steps.last().click()
  await expect(steps.last()).toHaveAttribute('aria-current', 'step')
  await leavePage(page)
  await expect
    .poll(() => guestVisits.flatMap((visit) => visit.steps))
    .toEqual([
      'home_viewed',
      'home_demo_interacted',
      'home_demo_completed',
      'home_demo_completed:by-hand',
    ])
})

test.describe('somebody signed in', () => {
  test.use({ account: 'signed-in' })

  test('is no visit without an account', async ({ page, guestVisits }) => {
    // The first page learns who is there; from then on the browser remembers the account.
    await page.goto('/projects')
    // Not the heading: it stands there while it is still asked who is signed in.
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('moveinly:account')))
      .not.toBeNull()
    await page.goto('/')
    await expect(
      page.getByRole('link', { name: 'Open my projects' }),
    ).toBeVisible()
    await leavePage(page)
    await page.waitForTimeout(300)
    expect(guestVisits).toEqual([])
  })
})
