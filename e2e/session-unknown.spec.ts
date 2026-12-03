import { ANN, expect, test } from './fixtures'
import type { Page } from '@playwright/test'

/**
 * Bug 8 of the states audit (2026-12-02): when the auth service cannot be asked and this browser
 * remembers no account, nobody is known to be signed out. Pages show their skeleton, then an
 * error with "Try again"; never the welcome, the sign-in form or "Sign in".
 */

const SESSION_UNKNOWN =
  'We could not check whether you are signed in. Check your connection and try again.'

/** The auth service cannot be reached until `reach` is called; then Ann is signed in. */
async function cutAuthOff(page: Page) {
  let isReachable = false
  let isHeld = true
  let held: Array<() => void> = []
  await page.route('**/api/auth/get-session', async (route) => {
    if (isReachable) return route.fulfill({ json: { user: ANN, session: {} } })
    // The first question waits until `fail` is called, so the waiting can be seen.
    if (isHeld) await new Promise<void>((resolve) => held.push(resolve))
    return route.abort('internetdisconnected')
  })
  return {
    fail: () => {
      isHeld = false
      for (const resolve of held) resolve()
      held = []
    },
    reach: () => {
      isReachable = true
    },
  }
}

const signInLink = (page: Page) =>
  page.getByRole('link', { name: 'Sign in', exact: true })

test('/projects shows its skeleton, then an error, never the welcome', async ({
  page,
}) => {
  const auth = await cutAuthOff(page)
  await page.goto('/projects')
  const main = page.getByRole('main')
  await expect(main.locator('[aria-busy="true"]').first()).toBeVisible()
  await expect(
    page.getByRole('banner').getByTestId('account-link-skeleton'),
  ).toBeVisible()
  auth.fail()

  await expect(main.getByRole('alert')).toHaveText(SESSION_UNKNOWN)
  await expect(
    page.getByRole('heading', { name: 'Your projects live in your account' }),
  ).toHaveCount(0)
  await expect(signInLink(page)).toHaveCount(0)

  auth.reach()
  await main.getByRole('button', { name: 'Try again' }).click()
  await expect(
    page.getByRole('button', { name: 'Create your first project' }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'ann@example.com' }),
  ).toBeVisible()
})

test('/account shows an error, not the sign-in form', async ({ page }) => {
  const auth = await cutAuthOff(page)
  auth.fail()
  await page.goto('/account')
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    SESSION_UNKNOWN,
  )
  await expect(page.getByLabel('E-mail')).toHaveCount(0)
})

test('/editor shows an error, not the welcome', async ({ page }) => {
  const auth = await cutAuthOff(page)
  auth.fail()
  await page.goto('/editor')
  await expect(page.getByRole('alert')).toHaveText(SESSION_UNKNOWN)
  await expect(
    page.getByRole('heading', { name: 'Your projects live in your account' }),
  ).toHaveCount(0)
})

test('/catalog shows an error, not the invitation to sign in', async ({
  page,
}) => {
  const auth = await cutAuthOff(page)
  auth.fail()
  await page.goto('/catalog')
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    SESSION_UNKNOWN,
  )
  await expect(
    page.getByText(
      'Sign in to browse real products with their sizes and prices, and put them on your plan.',
    ),
  ).toHaveCount(0)
  await expect(signInLink(page)).toHaveCount(0)
})
