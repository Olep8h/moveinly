import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

/**
 * Projects belong to an account in this browser. The account's projects are stood in for by the
 * fixture (`answerProjects`): it answers, holds nothing, and takes no writes, so nothing reaches
 * the account: signing out keeps the project here, hidden, for that account alone.
 */

const ACCOUNTS = {
  'ann@example.com': { id: 'user-1', name: 'Ann', email: 'ann@example.com' },
  'bob@example.com': { id: 'user-2', name: 'Bob', email: 'bob@example.com' },
}
type Email = keyof typeof ACCOUNTS
const PASSWORD = 'correct horse'

/** Stands in for the auth service: two accounts, the session in this object. */
async function fakeAuth(page: Page) {
  let current: Email | null = null
  await page.route('**/api/auth/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace(
      /^.*\/api\/auth\//,
      '',
    )
    const body = route.request().postDataJSON() as Record<string, string> | null
    if (path === 'get-session')
      return route.fulfill({
        json: current ? { user: ACCOUNTS[current], session: {} } : null,
      })
    if (path === 'sign-in/email') {
      const email = body?.email as Email | undefined
      if (email && email in ACCOUNTS && body?.password === PASSWORD) {
        current = email
        return route.fulfill({ json: { user: ACCOUNTS[email] } })
      }
      return route.fulfill({
        status: 401,
        json: { code: 'INVALID_EMAIL_OR_PASSWORD' },
      })
    }
    if (path === 'sign-out') {
      current = null
      return route.fulfill({ json: { success: true } })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  await page.route('**/api/taste', (route) =>
    route.fulfill({ json: { status: 'ok', taste: null } }),
  )
}

const welcome = (page: Page) =>
  page.getByRole('heading', { name: 'Your projects live in your account' })

/** Signs in from the welcome of `/projects`, and lands back on the projects. */
async function signInFromWelcome(page: Page, email: Email) {
  await page.goto('/projects')
  await expect(welcome(page)).toBeVisible()
  // A click made while the page is still starting up can be lost: try until it takes.
  await expect(async () => {
    await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(/\/account\?next=%2Fprojects$/, {
      timeout: 2000,
    })
  }).toPass()
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByLabel('Password').press('Enter')
  await expect(page).toHaveURL(/\/projects$/)
}

/** Ann makes a project named "Karlín"; resolves to its own address. */
async function makeKarlin(page: Page) {
  await expect(
    page.getByRole('button', { name: 'Create your first project' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'New project' }).first().click()
  await page.getByRole('button', { name: 'Open the empty plan' }).click()
  await expect(page.locator('canvas').first()).toBeVisible()
  const name = page.getByRole('textbox', { name: 'Project name' })
  await name.fill('Karlín')
  await name.press('Enter')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  await page.getByRole('link', { name: 'All projects' }).click()
  const open = page.getByRole('link', { name: 'Open Karlín' })
  await expect(open).toBeVisible()
  const href = await open.getAttribute('href')
  if (!href) throw new Error('the project has no address')
  return href
}

/** Signs out on the account page; the account does not have "Karlín", and it stays here. */
async function signOutKeepingKarlin(page: Page) {
  await page.goto('/account')
  await page.getByRole('button', { name: 'Sign out' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('Some projects are not in your account')
  await expect(dialog.getByRole('listitem')).toHaveText([/^Karlín.*not sent/])
  await dialog
    .getByRole('button', { name: 'Sign out and keep them here' })
    .click()
  await expect(page.getByLabel('E-mail')).toBeVisible()
}

test('a project leaves with its account and comes back with it', async ({
  page,
}) => {
  await fakeAuth(page)
  await signInFromWelcome(page, 'ann@example.com')
  const address = await makeKarlin(page)
  await signOutKeepingKarlin(page)

  await page.goto('/projects')
  await expect(welcome(page)).toBeVisible()
  await expect(page.getByText('Karlín')).toHaveCount(0)
  await page.goto(address)
  await expect(welcome(page)).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(0)

  await signInFromWelcome(page, 'ann@example.com')
  await page.getByRole('link', { name: 'Open Karlín' }).click()
  await expect(page.getByRole('textbox', { name: 'Project name' })).toHaveValue(
    'Karlín',
  )
})

test('another account signed in on the same browser does not see it', async ({
  page,
}) => {
  await fakeAuth(page)
  await signInFromWelcome(page, 'ann@example.com')
  const address = await makeKarlin(page)
  await signOutKeepingKarlin(page)

  await signInFromWelcome(page, 'bob@example.com')
  await expect(
    page.getByRole('button', { name: 'Create your first project' }),
  ).toBeVisible()
  await expect(page.getByText('Karlín')).toHaveCount(0)
  await page.goto(address)
  await expect(page.getByText('Project not found')).toBeVisible()
  // Bob has nothing to keep here: he signs out at once.
  await page.goto('/account')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByLabel('E-mail')).toBeVisible()

  await signInFromWelcome(page, 'ann@example.com')
  await expect(page.getByRole('link', { name: 'Open Karlín' })).toBeVisible()
})

for (const width of [1280, 400]) {
  test(`the welcome's buttons are the app's ordinary 36 px ones (${width} px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 860 })
    await page.goto('/projects')
    await expect(welcome(page)).toBeVisible()
    const main = page.getByRole('main')
    for (const name of ['Create account', 'Sign in']) {
      const box = await main
        .getByRole('link', { name, exact: true })
        .boundingBox()
      expect(box?.height, name).toBe(36)
    }
  })
}

test('the welcome shows the six steps, and "Create account" opens on that form', async ({
  page,
}) => {
  await page.goto('/projects')
  await expect(welcome(page)).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'How it goes' }).getByRole('listitem'),
  ).toHaveText([
    'Style (Start here)',
    'Account (Start here)',
    'Plan',
    'Furniture',
    'Product',
    'Catalogue',
  ])
  // A click made while the page is still starting up can be lost: try until it takes.
  await expect(async () => {
    await page
      .getByRole('main')
      .getByRole('link', { name: 'Create account' })
      .click()
    await expect(page).toHaveURL(/\/account\?.*mode=sign-up/, {
      timeout: 2000,
    })
  }).toPass()
  await expect(
    page
      .getByRole('group', { name: 'Sign in or create an account' })
      .getByRole('button', { name: 'Create account' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Name')).toBeVisible()
})
