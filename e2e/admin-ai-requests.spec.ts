import { expect, test } from './fixtures'
import { openAdminPage } from './support/admin'
import type { Page } from '@playwright/test'

/** The owner's access requests for "Plan from a picture" (`/admin/ai-requests`). */

const PATH = '/admin/ai-requests'
const requests = (page: Page) =>
  page.getByRole('table', { name: 'Access requests, newest first' })
const rowOf = (page: Page, email: string) =>
  requests(page).getByRole('row').filter({ hasText: email })
const attempts = (page: Page) =>
  page.getByRole('table', { name: 'Attempts, newest first' })
const attemptRow = (page: Page, n: number) =>
  attempts(page).getByRole('row').nth(n)
const ATTEMPT = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

test.describe('as the owner', () => {
  test.use({ account: 'signed-in', admin: 'owner' })

  test('the owner sees the waiting requests, the spend, and approves one', async ({
    page,
    adminState,
  }) => {
    await openAdminPage(page, { path: PATH })
    await expect(
      page.getByRole('heading', { level: 1, name: 'Plan from a picture' }),
    ).toBeVisible()
    await expect(page).toHaveTitle('Plan from a picture · moveinly')
    await expect(page.getByText('12.35 / 85 USD')).toBeVisible()
    await expect(
      page.getByText('Attempts left in all grants').locator('..'),
    ).toContainText('3')

    // Waiting only by default, newest first, with the header row.
    await expect(requests(page).getByRole('row')).toHaveCount(3)
    await expect(requests(page).getByRole('row').nth(1)).toContainText(
      'eva@example.com',
    )
    const eva = rowOf(page, 'eva@example.com')
    await expect(eva).toContainText('A new-build flat in Brno')
    await expect(eva).toContainText('Waiting')
    await expect(
      eva.getByRole('link', { name: 'eva@example.com' }),
    ).toHaveAttribute('href', 'mailto:eva@example.com')
    await expect(rowOf(page, 'tom@example.com')).toContainText('No note')

    // Approve with the default number, then with another.
    const count = eva.getByLabel('Attempts for eva@example.com')
    await expect(count).toHaveValue('5')
    await count.fill('8')
    await eva.getByRole('button', { name: 'Approve' }).click()
    await expect(
      page.getByRole('status').filter({ hasText: 'Saved: eva@example.com' }),
    ).toHaveCount(1)
    // It left the waiting list.
    await expect(requests(page).getByRole('row')).toHaveCount(2)
    expect(adminState.aiDecisions).toEqual([
      { ownerId: 'user-21', action: 'approve', count: 8 },
    ])
    await expect(
      page.getByText('Attempts left in all grants').locator('..'),
    ).toContainText('11')
  })

  test('the owner rejects, adds attempts and revokes', async ({
    page,
    adminState,
  }) => {
    await openAdminPage(page, { path: PATH })
    await rowOf(page, 'tom@example.com')
      .getByRole('button', { name: 'Reject' })
      .click()
    await expect(rowOf(page, 'tom@example.com')).toHaveCount(0)

    await page.getByLabel('State').selectOption('approved')
    await expect(page).toHaveURL(/state=approved/)
    const lena = rowOf(page, 'lena@example.com')
    await expect(lena).toContainText('2 / 5')
    await lena.getByLabel('Attempts to add for lena@example.com').fill('3')
    await lena.getByRole('button', { name: 'Add' }).click()
    await expect(lena).toContainText('2 / 8')
    await lena.getByRole('button', { name: 'Revoke' }).click()
    await expect(rowOf(page, 'lena@example.com')).toHaveCount(0)

    await page.getByLabel('State').selectOption('all')
    await expect(rowOf(page, 'lena@example.com')).toContainText('Revoked')
    await expect(rowOf(page, 'lena@example.com')).toContainText('2 / 2')
    // A rejected or revoked account can be approved again.
    await expect(
      rowOf(page, 'spam@example.com').getByRole('button', { name: 'Approve' }),
    ).toBeVisible()
    expect(adminState.aiDecisions).toEqual([
      { ownerId: 'user-22', action: 'reject' },
      { ownerId: 'user-23', action: 'add', count: 3 },
      { ownerId: 'user-23', action: 'revoke' },
    ])
  })

  test('a number outside 1 to 50 is not sent', async ({ page, adminState }) => {
    await openAdminPage(page, { path: PATH })
    const eva = rowOf(page, 'eva@example.com')
    await eva.getByLabel('Attempts for eva@example.com').fill('51')
    await eva.getByRole('button', { name: 'Approve' }).click()
    await eva.getByLabel('Attempts for eva@example.com').fill('0')
    await eva.getByRole('button', { name: 'Approve' }).click()
    await expect(rowOf(page, 'eva@example.com')).toContainText('Waiting')
    expect(adminState.aiDecisions).toEqual([])
  })

  test('a decision the server refuses is said, and the list is the server’s', async ({
    page,
  }) => {
    await page.route('**/api/admin/ai-requests/*/*', (route) =>
      route.fulfill({ status: 503, json: { status: 'unavailable' } }),
    )
    await openAdminPage(page, { path: PATH })
    await rowOf(page, 'tom@example.com')
      .getByRole('button', { name: 'Reject' })
      .click()
    await expect(page.getByRole('alert')).toHaveText(
      'The change could not be saved. The list shows what the server has now.',
    )
    await expect(rowOf(page, 'tom@example.com')).toContainText('Waiting')
  })

  test('the list says when nothing is waiting, and when it could not load', async ({
    page,
    adminState,
  }) => {
    adminState.aiRequests = adminState.aiRequests.filter(
      (row) => row.state !== 'requested',
    )
    await openAdminPage(page, { path: PATH })
    await expect(page.getByText('No requests are waiting.')).toBeVisible()

    let failing = true
    await page.route('**/api/admin/ai-requests?*', (route) =>
      failing
        ? route.fulfill({ status: 503, json: { status: 'unavailable' } })
        : route.fallback(),
    )
    await page.getByLabel('State').selectOption('all')
    await expect(
      page.getByRole('alert').filter({
        hasText: 'The requests could not be loaded.',
      }),
    ).toBeVisible()
    failing = false
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(requests(page).getByRole('row')).toHaveCount(3)
  })

  test('the owner’s pages link to each other', async ({ page }) => {
    await openAdminPage(page, { path: PATH })
    const nav = page.getByRole('navigation', { name: "Owner's pages" })
    await expect(
      nav.getByRole('link', { name: 'Plan from a picture' }),
    ).toHaveAttribute('aria-current', 'page')
    await nav.getByRole('link', { name: 'Feedback' }).click()
    await expect(page).toHaveURL(/\/admin\/feedback$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Feedback' }),
    ).toBeVisible()
    await page
      .getByRole('navigation', { name: "Owner's pages" })
      .getByRole('link', { name: 'Plan from a picture' })
      .click()
    await expect(page).toHaveURL(/\/admin\/ai-requests$/)
  })

  test('the owner sees every attempt: status, charge, cost, time, what it gave', async ({
    page,
  }) => {
    await openAdminPage(page, { path: PATH })
    await expect(
      page.getByRole('heading', { level: 2, name: 'Attempts' }),
    ).toBeVisible()
    // Newest first, with the header row.
    await expect(attempts(page).getByRole('row')).toHaveCount(7)

    const running = attemptRow(page, 1)
    await expect(running).toContainText('eva@example.com')
    await expect(running).toContainText('Running')
    await expect(running).toContainText('Pending')
    await expect(running.getByRole('link')).toHaveCount(0)

    const done = attemptRow(page, 2)
    for (const text of [
      'lena@example.com',
      'Done',
      'Yes',
      '0.15',
      '38 s',
      '5',
      '11',
      'no-scale',
      'area-mismatch ×2',
    ])
      await expect(done).toContainText(text)
    const result = done.getByRole('link', { name: /^Result/ })
    await expect(result).toHaveAttribute(
      'href',
      `/api/admin/ai-generations/${ATTEMPT(2)}/result`,
    )
    await expect(result).toHaveAttribute('target', '_blank')
    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      result.click(),
    ])
    await expect(popup.locator('body')).toContainText('floor-plan')
    await popup.close()

    const givenBack = attemptRow(page, 3)
    await expect(givenBack).toContainText('Given back')
    await expect(givenBack).toContainText('No')
    await expect(givenBack).toContainText('2 s')
    await expect(givenBack).toContainText('overloaded')
    // A failed attempt says why, as the server's code, in the column "Reason".
    const failed = attemptRow(page, 4)
    await expect(failed).toContainText('Failed')
    await expect(failed).toContainText('Yes')
    await expect(failed).toContainText('0.43')
    const reasonColumn = attempts(page).getByRole('columnheader', {
      name: 'Reason',
    })
    await expect(reasonColumn).toBeVisible()
    const reasonAt = await reasonColumn.evaluate(
      (head) => (head as HTMLTableCellElement).cellIndex,
    )
    // The cell also holds the label the narrow card shows ("Reason").
    await expect(failed.getByRole('cell').nth(reasonAt)).toContainText(
      'max-tokens',
    )
    // A done one has nothing to explain: a dash, read as "None".
    await expect(done.getByRole('cell').nth(reasonAt)).toContainText('—None')
    await expect(done.getByRole('cell').nth(reasonAt)).not.toContainText(
      'max-tokens',
    )
    const closed = attemptRow(page, 5)
    await expect(closed).toContainText('Closed account')
    await expect(closed).toContainText('None')
    // Past 30 days the answer is gone: no link.
    await expect(attemptRow(page, 6)).toContainText('sketch')
    await expect(attemptRow(page, 6).getByRole('link')).toHaveCount(0)
  })

  test('on a narrow screen each attempt is a card that names its reason', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openAdminPage(page, { path: PATH })
    const failed = attemptRow(page, 4)
    await expect(failed).toContainText('Failed')
    const reason = failed.getByText('max-tokens', { exact: true })
    await expect(reason).toBeVisible()
    // The column's name stands over the code in the card.
    const label = failed.getByText('Reason', { exact: true })
    await expect(label).toBeVisible()
    const [labelBox, reasonBox] = await Promise.all([
      label.boundingBox(),
      reason.boundingBox(),
    ])
    expect(labelBox && reasonBox && labelBox.y < reasonBox.y).toBe(true)
  })

  test('a long address breaks only before its "@", never in a name', async ({
    page,
    adminState,
  }) => {
    const long = 'jana.novakova-dlouha.prijmeni'
    const domain = '@stavebni-sporitelna-ceske-sporitelny.example.cz'
    adminState.aiAttempts[0].email = `${long}${domain}`
    await page.setViewportSize({ width: 1024, height: 800 })
    await openAdminPage(page, { path: PATH })
    const row = attemptRow(page, 1)
    await expect(row).toContainText(`${long}${domain}`)
    // Each part stands on one line of its own (a line is 20 px here).
    for (const part of [long, domain]) {
      const box = await row.getByText(part, { exact: true }).boundingBox()
      expect(box?.height).toBeLessThan(30)
    }
  })

  test('the attempts are filtered by account, kept in the address', async ({
    page,
  }) => {
    await openAdminPage(page, { path: PATH })
    const account = page.getByLabel('Account', { exact: true })
    await account.selectOption({ label: 'lena@example.com' })
    await expect(page).toHaveURL(/owner=user-23/)
    await expect(attempts(page).getByRole('row')).toHaveCount(5)
    // The requests' filter keeps the account.
    await page.getByLabel('State').selectOption('all')
    await expect(page).toHaveURL(/state=all/)
    await expect(page).toHaveURL(/owner=user-23/)
    await expect(account).toHaveValue('user-23')

    await account.selectOption({ label: 'tom@example.com' })
    await expect(page.getByText('No attempts from this account.')).toBeVisible()
    await account.selectOption({ label: 'All accounts' })
    await expect(page).not.toHaveURL(/owner=/)
    await expect(attempts(page).getByRole('row')).toHaveCount(7)
  })

  test('the attempts say when there are none, and when they could not load', async ({
    page,
    adminState,
  }) => {
    adminState.aiAttempts = []
    let failing = true
    await page.route('**/api/admin/ai-generations*', (route) =>
      failing
        ? route.fulfill({ status: 503, json: { status: 'unavailable' } })
        : route.fallback(),
    )
    await openAdminPage(page, { path: PATH })
    await expect(
      page.getByRole('alert').filter({
        hasText: 'The attempts could not be loaded.',
      }),
    ).toBeVisible()
    failing = false
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByText('No attempts yet.')).toBeVisible()
  })

  test('the page is in Czech too', async ({ page }) => {
    await openAdminPage(page, { path: PATH, locale: 'cs' })
    await expect(page).toHaveURL(/\/cs\/admin\/ai-requests/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Plán z obrázku' }),
    ).toBeVisible()
    await expect(page.getByText('12,35 / 85 USD')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Schválit' }).first(),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { level: 2, name: 'Pokusy' }),
    ).toBeVisible()
    await expect(
      page.getByRole('table', { name: 'Pokusy, nejnovější nahoře' }),
    ).toContainText('Vráceno')
  })
})

test.describe('as anyone else', () => {
  test.use({ account: 'signed-in' })

  test('a non-owner sees not found', async ({ page }) => {
    // The server answers the path as one that does not exist.
    const response = await page.goto(PATH)
    expect(response?.status()).toBe(404)
    await expect(page.getByText('Not Found')).toBeVisible()
    // Reached by the app's own router, the page turns into the not-found page.
    await openAdminPage(page, { path: PATH })
    await expect(page.getByText('Not Found')).toBeVisible()
    await expect(requests(page)).toHaveCount(0)
    await expect(page.getByText('12.35')).toHaveCount(0)
    await expect(page).not.toHaveTitle(/Plan from a picture/)
  })
})

test('signed out, the page and the APIs answer nothing', async ({
  page,
  request,
}) => {
  const response = await page.goto(`/cs${PATH}`)
  expect(response?.status()).toBe(404)
  // The test server's own answers, past the browser's stand-ins.
  const list = await request.get('/api/admin/ai-requests')
  expect(list.status()).toBe(404)
  expect(list.headers()['cache-control']).toBe('no-store')
  const approve = await request.post('/api/admin/ai-requests/user-1/approve', {
    data: { count: 5 },
  })
  expect(approve.status()).toBe(404)
  const own = await request.get('/api/ai-access')
  expect(own.status()).toBe(401)
})
