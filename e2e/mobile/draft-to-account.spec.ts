import { expect, test } from '../fixtures'
import { takeProjects } from '../support/accountProjects'
import { approvedAccess } from '../support/planDrafts'
import { makePlanPng } from '../support/png'
import type { Page } from '@playwright/test'

// A draft used on a phone: the new project goes to the account by itself, its picture first, and
// the line over the plan says so without a visit to the projects page.
test.use({ account: 'signed-in' })

test.beforeEach(({ planDrafts, aiAccess }) => {
  planDrafts.enabled = true
  aiAccess.access = approvedAccess()
})

async function useDraft(page: Page) {
  await page.goto('/projects/new')
  await page.getByTestId('picture-file-input').setInputFiles({
    name: 'plan.png',
    mimeType: 'image/png',
    buffer: makePlanPng(600, 400),
  })
  await page.getByRole('button', { name: 'Read the plan' }).click()
  await page
    .getByRole('button', { name: 'Use this draft' })
    .click({ timeout: 20_000 })
  await page.locator('canvas').first().waitFor({ timeout: 20_000 })
}

/** What reaches the account, in order: the picture's file and the project, each by its id. */
async function listenToAccount(page: Page, storage: 'there' | 'none') {
  const sent: string[] = []
  const pictures: Array<{ bytes: number; type: string; owner: string }> = []
  await page.route('**/api/images/**', (route) => {
    const request = route.request()
    if (request.method() !== 'PUT') return route.fallback()
    sent.push('picture')
    pictures.push({
      bytes: request.postDataBuffer()?.byteLength ?? 0,
      type: request.headers()['content-type'],
      owner: request.headers()['x-owner-id'],
    })
    return storage === 'there'
      ? route.fulfill({ json: { status: 'ok' } })
      : route.fulfill({ status: 501, json: { status: 'no-storage' } })
  })
  await takeProjects(page, () => sent.push('project'))
  return { sent, pictures }
}

test('with a storage for pictures (production): the picture goes first, then the project', async ({
  page,
}) => {
  const { sent, pictures } = await listenToAccount(page, 'there')
  await useDraft(page)
  const line = page.getByTestId('phone-line')
  await expect(line.getByRole('button', { name: 'Send link' })).toBeVisible()
  await expect(line.getByText(/only in this browser/)).toHaveCount(0)
  expect(sent.slice(0, 2)).toEqual(['picture', 'project'])
  // The sheet itself, once, for this account.
  expect(pictures).toHaveLength(1)
  expect(pictures[0]).toMatchObject({ type: 'image/jpeg', owner: 'user-1' })
  expect(pictures[0].bytes).toBeGreaterThan(1000)
})

test('without a storage (the preview): the project goes all the same', async ({
  page,
}) => {
  const { sent } = await listenToAccount(page, 'none')
  await useDraft(page)
  await expect(
    page.getByTestId('phone-line').getByRole('button', { name: 'Send link' }),
  ).toBeVisible()
  expect(sent).toContain('project')
})

test('the message says where walls can be changed, not to change them here', async ({
  page,
}) => {
  await useDraft(page)
  await expect(
    page.getByText(
      'Draft added: rooms 2, doors 1, windows 1. Walls can be changed on a computer or tablet.',
    ),
  ).toBeVisible()
  await expect(page.getByText(/Next: check the walls/)).toHaveCount(0)
  // Across the screen, not a narrow column over the plan: four lines at most.
  const toast = await page.getByTestId('action-toast').boundingBox()
  const width = page.viewportSize()?.width ?? 0
  expect(toast?.height).toBeLessThan(100)
  expect(toast?.x).toBeGreaterThanOrEqual(0)
  expect((toast?.x ?? 0) + (toast?.width ?? 0)).toBeLessThanOrEqual(width)
})
