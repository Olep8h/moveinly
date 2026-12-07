import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

/** "Plan from a picture (beta)" on the account page: asking for access, and where it stands. */

test.use({ account: 'signed-in' })

const section = (page: Page) =>
  page.getByRole('region', { name: 'Plan from a picture (beta)' })

test('asks for access with a note, then says it is waiting', async ({
  page,
  aiAccess,
}) => {
  await page.goto('/account')
  const access = section(page)
  await expect(access).toBeVisible()
  await access.getByLabel('Note (optional)').fill('  A new flat in Brno  ')
  await access.getByRole('button', { name: 'Ask for access' }).click()
  await expect(access.getByRole('status')).toHaveText(
    'Your request is waiting for approval. The answer will be shown here.',
  )
  await expect(access.getByLabel('Note (optional)')).toHaveCount(0)
  expect(aiAccess.requested).toEqual(['A new flat in Brno'])

  // After a reload it still says so.
  await page.reload()
  await expect(section(page).getByRole('status')).toContainText(
    'waiting for approval',
  )
})

test('asks without a note', async ({ page, aiAccess }) => {
  await page.goto('/account')
  await section(page).getByRole('button', { name: 'Ask for access' }).click()
  await expect(section(page).getByRole('status')).toContainText('waiting')
  expect(aiAccess.requested).toEqual([null])
})

test('a note over 500 characters is not sent', async ({ page, aiAccess }) => {
  await page.goto('/account')
  const access = section(page)
  const note = access.getByLabel('Note (optional)')
  await note.fill('a'.repeat(501))
  await expect(note).toHaveAttribute('aria-invalid', 'true')
  await expect(
    access.getByText('The note is too long: at most 500 characters.'),
  ).toBeVisible()
  await expect(
    access.getByRole('button', { name: 'Ask for access' }),
  ).toHaveAttribute('aria-disabled', 'true')
  await note.fill('a'.repeat(500))
  await expect(note).not.toHaveAttribute('aria-invalid')
  expect(aiAccess.requested).toEqual([])
})

test('says when the request could not be sent, and keeps the note', async ({
  page,
}) => {
  await page.route('**/api/ai-access', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 503, json: { status: 'unavailable' } })
      : route.fallback(),
  )
  await page.goto('/account')
  const access = section(page)
  await access.getByLabel('Note (optional)').fill('Please')
  await access.getByRole('button', { name: 'Ask for access' }).click()
  await expect(access.getByRole('alert')).toHaveText(
    'The request could not be sent. Check your connection and try again.',
  )
  await expect(access.getByLabel('Note (optional)')).toHaveValue('Please')
})

test('shows the attempts left of an approved account', async ({
  page,
  aiAccess,
}) => {
  aiAccess.access = {
    state: 'approved',
    granted: 5,
    used: 2,
    requestedAt: '2026-12-06T10:00:00.000Z',
  }
  await page.goto('/account')
  await expect(section(page).getByRole('status')).toHaveText(
    'Approved. Attempts left: 3 of 5.',
  )
  await expect(
    section(page).getByRole('button', { name: 'Ask for access' }),
  ).toHaveCount(0)
})

test('says when access was not approved, or ended', async ({
  page,
  aiAccess,
}) => {
  aiAccess.access = {
    state: 'rejected',
    granted: 0,
    used: 0,
    requestedAt: '2026-12-06T10:00:00.000Z',
  }
  await page.goto('/account')
  await expect(section(page).getByRole('status')).toHaveText(
    'Not approved for now.',
  )
  aiAccess.access = { ...aiAccess.access, state: 'revoked' }
  await page.reload()
  await expect(section(page).getByRole('status')).toHaveText('Access ended.')
})

test('says when the access could not be loaded, and tries again', async ({
  page,
}) => {
  let failing = true
  await page.route('**/api/ai-access', (route) =>
    failing
      ? route.fulfill({ status: 503, json: { status: 'unavailable' } })
      : route.fallback(),
  )
  await page.goto('/account')
  const access = section(page)
  await expect(access.getByRole('alert')).toHaveText(
    'Access to Plan from a picture could not be loaded.',
  )
  failing = false
  await access.getByRole('button', { name: 'Try again' }).click()
  await expect(
    access.getByRole('button', { name: 'Ask for access' }),
  ).toBeVisible()
})

test('the section is in Czech too', async ({ page }) => {
  await page.goto('/cs/account')
  const access = page.getByRole('region', { name: 'Plán z obrázku (beta)' })
  await expect(
    access.getByRole('button', { name: 'Požádat o přístup' }),
  ).toBeVisible()
  await expect(access.getByLabel('Poznámka (nepovinná)')).toBeVisible()
})
