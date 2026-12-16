import { expect, test } from './fixtures'
import { openAdminPage } from './support/admin'
import type { Page } from '@playwright/test'

/** The owner's feedback list and weekly funnel (`/admin/feedback`). */

const messages = (page: Page) =>
  page.getByRole('table', { name: 'Messages, newest first' })
const rowOf = (page: Page, text: string) =>
  messages(page).getByRole('row').filter({ hasText: text })

test.describe('as the owner', () => {
  test.use({ admin: 'owner' })

  test('the owner sees the messages, filters them and marks one done', async ({
    page,
    adminState,
  }) => {
    await openAdminPage(page)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Feedback' }),
    ).toBeVisible()
    await expect(page).toHaveURL(/\/admin\/feedback/)
    await expect(page).toHaveTitle('Feedback · moveinly')

    // New messages only by default: five of the six, newest first.
    await expect(messages(page).getByRole('row')).toHaveCount(6)
    await expect(messages(page).getByRole('row').nth(1)).toContainText(
      'Would love IKEA',
    )

    // What was sent with a message, the reply address and the screenshot.
    const first = rowOf(page, 'Would love IKEA')
    await expect(first).toContainText('Poland')
    await expect(first).toContainText(
      'Shops: IKEA, Agata · /catalog · English · 1440 × 900 @2x · build e2f5c07 · screenshot',
    )
    await expect(
      first.getByRole('link', { name: 'marta@example.com' }),
    ).toHaveAttribute('href', 'mailto:marta@example.com')
    await expect(
      first.getByRole('link', { name: 'screenshot' }),
    ).toHaveAttribute(
      'href',
      '/api/admin/feedback/3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e01/screenshot',
    )
    await expect(rowOf(page, 'A crib')).toContainText('No reply address')
    await expect(rowOf(page, 'L-shaped')).toContainText('Guest')

    // The countries come from the rows, with how many each has.
    const country = page.getByLabel('Country')
    await expect(country.getByRole('option')).toHaveText([
      'All countries',
      'Germany (1)',
      'Poland (1)',
    ])
    await country.selectOption('PL')
    await expect(page).toHaveURL(/country=PL/)
    await expect(messages(page).getByRole('row')).toHaveCount(2)
    // The other countries stay on offer while one is chosen.
    await expect(country.getByRole('option')).toHaveCount(3)

    await page.getByLabel('State').selectOption('all')
    await expect(messages(page).getByRole('row')).toHaveCount(3)
    await expect(rowOf(page, 'Black Red White')).toContainText('Done')

    await country.selectOption('')
    await page.getByLabel('Topic').selectOption('bug')
    await expect(messages(page).getByRole('row')).toHaveCount(2)
    await expect(messages(page)).toContainText('door handle')

    // Marking done shows at once, keeps the focus, and is sent once.
    const markDone = rowOf(page, 'door handle').getByRole('button', {
      name: 'Mark done',
    })
    await markDone.focus()
    await markDone.press('Enter')
    const done = rowOf(page, 'door handle').getByRole('button', {
      name: 'Done',
    })
    await expect(done).toHaveAttribute('aria-disabled', 'true')
    await expect(done).toBeFocused()
    await expect(
      page.getByRole('status').filter({ hasText: 'Marked done.' }),
    ).toHaveCount(1)
    // A second press does nothing.
    await done.dispatchEvent('click')
    expect(adminState.marked).toEqual(['3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e02'])
  })

  test('a "Mark done" the server refuses is taken back with an alert', async ({
    page,
  }) => {
    await page.route('**/api/admin/feedback/*/done', (route) =>
      route.fulfill({ status: 503, json: { status: 'unavailable' } }),
    )
    await openAdminPage(page)
    const row = rowOf(page, 'A crib')
    await row.getByRole('button', { name: 'Mark done' }).click()
    await expect(page.getByRole('alert')).toHaveText(
      'The message could not be marked done. Try again.',
    )
    await expect(row.getByRole('button', { name: 'Mark done' })).toBeVisible()
    await expect(
      row.getByRole('button', { name: 'Mark done' }),
    ).not.toHaveAttribute('aria-disabled')
  })

  test('the filters come from the address, and a value edited by hand is ignored', async ({
    page,
  }) => {
    await openAdminPage(page, {
      search: { topic: 'country', state: 'all', country: 'nope' },
    })
    await expect(page.getByLabel('Topic')).toHaveValue('country')
    await expect(page.getByLabel('State')).toHaveValue('all')
    await expect(page.getByLabel('Country')).toHaveValue('')
    await expect(messages(page).getByRole('row')).toHaveCount(4)
  })

  test('the owner sees the weekly funnel', async ({ page }) => {
    await openAdminPage(page)
    const funnel = page.getByRole('table', {
      name: 'Visits and accounts that did each step in a week, newest week first',
    })
    await expect(funnel).toBeVisible()
    const headers = funnel.getByRole('columnheader')
    // The week, the two halves' names, 11 steps of visits and 16 of accounts.
    await expect(headers).toHaveCount(35)
    await expect(headers.first()).toHaveText('Week')
    await expect(headers.nth(1)).toHaveText('Visits without an account')
    await expect(headers.nth(2)).toHaveText('Accounts')
    await expect(headers.nth(3)).toHaveText('Home page')
    await expect(headers.nth(14)).toHaveText('Signed up')
    await expect(headers.last()).toHaveText('Returned')
    // Twelve weeks, newest first, a week's start under its name.
    await expect(funnel.getByRole('rowheader')).toHaveCount(12)
    await expect(funnel.getByRole('rowheader').first()).toHaveText(
      '2026-W49 from Nov 30',
    )
    const newest = funnel.getByRole('row').nth(2).getByRole('cell')
    await expect(newest.first()).toHaveText('100')
    await expect(newest.nth(11)).toHaveText('9')
    // What the sign-up loses, beside the threshold.
    await expect(page.getByText(/^Sign-up, this week and the last/)).toHaveText(
      /\d+ visits saw it, 15 accounts were made, \d+ % lost/,
    )
    // The filters are for the visits alone.
    await page.getByLabel('Device').selectOption('Phones')
    await expect(newest.first()).toHaveText('60')
    await page
      .getByRole('combobox', { name: 'Language' })
      .selectOption('English')
    await expect(newest.first()).toHaveText('0')
    await expect(newest.nth(11)).toHaveText('9')
    await page.getByLabel('Device').selectOption('All devices')
    await expect(newest.first()).toHaveText('40')
    // The quiz, round by round.
    await expect(
      page
        .getByRole('table', { name: /by step and detail/ })
        .getByRole('rowheader', { name: 'Quiz round: 3' }),
    ).toBeVisible()
    // It scrolls in its own box, which the keyboard reaches.
    await expect(
      page.getByRole('region', { name: 'Funnel by week' }),
    ).toHaveAttribute('tabindex', '0')
  })

  test('the list says when it could not load, and tries again', async ({
    page,
  }) => {
    let failing = true
    await page.route('**/api/admin/feedback?*', (route) =>
      failing
        ? route.fulfill({ status: 503, json: { status: 'unavailable' } })
        : route.fallback(),
    )
    await openAdminPage(page)
    const error = page.getByRole('alert').filter({
      hasText: 'The messages could not be loaded.',
    })
    await expect(error).toBeVisible()
    // The funnel still came.
    await expect(
      page.getByRole('heading', { name: 'Funnel by week' }),
    ).toBeVisible()
    failing = false
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(messages(page).getByRole('row')).toHaveCount(6)
  })

  test('the list says when there is nothing new', async ({
    page,
    adminState,
  }) => {
    adminState.messages = []
    await openAdminPage(page)
    await expect(page.getByText('No new messages.')).toBeVisible()
    await expect(messages(page)).toHaveCount(0)
  })

  test('the page is in Czech too', async ({ page }) => {
    await openAdminPage(page, { locale: 'cs' })
    await expect(page).toHaveURL(/\/cs\/admin\/feedback/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Zpětná vazba' }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Označit jako vyřízené' }).first(),
    ).toBeVisible()
    await expect(page.getByLabel('Země').getByRole('option').nth(2)).toHaveText(
      'Polsko (1)',
    )
  })
})

test.describe('as anyone else', () => {
  test.use({ account: 'signed-in' })

  test('a non-owner sees not found', async ({ page }) => {
    // The server answers the path as one that does not exist.
    const response = await page.goto('/admin/feedback')
    expect(response?.status()).toBe(404)
    expect(response?.headers()['cache-control']).toBe('no-store')
    await expect(page.getByText('Not Found')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Feedback' })).toHaveCount(0)
    await expect(page).not.toHaveTitle(/Feedback/)
    // Nor is the address rewritten with the page's filters once it has come to life.
    await page.waitForLoadState('networkidle')
    expect(new URL(page.url()).search).toBe('')

    // Reached by the router, the page asks the server, hears "not found", and says the same.
    await openAdminPage(page)
    await expect(page.getByText('Not Found')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Feedback' })).toHaveCount(0)
    await expect(page.getByRole('table')).toHaveCount(0)
    await expect(page).not.toHaveTitle(/Feedback/)
  })
})

test('signed out, the owner page and its API do not exist', async ({
  page,
  request,
}) => {
  const response = await page.goto('/cs/admin/feedback')
  expect(response?.status()).toBe(404)
  await expect(page.getByText('Not Found')).toBeVisible()
  // The test server's own answer, past the browser's stand-ins.
  for (const path of [
    '/api/admin/feedback',
    '/api/admin/funnel',
    '/api/admin/feedback/3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e01/screenshot',
  ]) {
    const answer = await request.get(path)
    expect(answer.status(), path).toBe(404)
    expect(answer.headers()['cache-control'], path).toBe('no-store')
    expect(await answer.text(), path).toContain('Not Found')
  }
  const done = await request.post(
    '/api/admin/feedback/3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e01/done',
  )
  expect(done.status()).toBe(404)
})
