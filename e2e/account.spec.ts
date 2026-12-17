import { expect, test } from './fixtures'
import { fakeAuth } from './support/fakeAuth'
import { leavePage } from './support/visit'

test('signs in, shows who is signed in on the projects page, and signs out', async ({
  page,
}) => {
  await fakeAuth(page)
  await page.goto('/projects')
  // A click made while the page is still starting up can be lost: try until it takes.
  await expect(async () => {
    await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(/\/account\?next=%2Fprojects$/, {
      timeout: 2000,
    })
  }).toPass()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Account')

  await page.getByLabel('E-mail').fill('ann@example.com')
  await page.getByLabel('Password').fill('wrong')
  await page
    .getByRole('button', { name: 'Sign in', exact: true })
    .last()
    .click()
  await expect(page.getByRole('alert')).toHaveText(
    'The e-mail or the password is not right.',
  )

  await page.getByLabel('Password').fill('correct horse')
  await page.getByLabel('Password').press('Enter')
  // Back where the person was going.
  await expect(page).toHaveURL(/\/projects$/)
  await expect(
    page.getByRole('link', { name: 'ann@example.com' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'ann@example.com' }).click()
  await expect(
    page.getByText('You are signed in as ann@example.com.'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByLabel('E-mail')).toBeVisible()
})

test('says so when signing out did not work, and still signs out on the next try', async ({
  page,
}) => {
  const state = await fakeAuth(page)
  state.signedIn = true
  state.signOutFails = true
  await page.goto('/account')
  await expect(
    page.getByText('You are signed in as ann@example.com.'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('alert')).toHaveText(
    'Could not sign out. Check the connection and try again.',
  )
  await expect(
    page.getByText('You are signed in as ann@example.com.'),
  ).toBeVisible()

  state.signOutFails = false
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByLabel('E-mail')).toBeVisible()
})

/** The funnel's events the page sent, without the visits (`returned`). */
const stepsIn = (events: string[]) =>
  events.filter((name) => name !== 'returned')

test('creates an account, confirming the address with the code from the e-mail', async ({
  page,
  trackedEvents,
}) => {
  const state = await fakeAuth(page)
  await page.goto('/account')
  const mode = page.getByRole('group', { name: 'Sign in or create an account' })
  await expect(async () => {
    await mode.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByLabel('Name')).toBeVisible({ timeout: 1000 })
  }).toPass()
  await page.getByLabel('Name').fill('Ann')
  await page.getByLabel('E-mail').fill('ann@example.com')
  await page.getByLabel('Password').fill('long enough password')
  await page.getByLabel('Password').press('Enter')
  await expect(page.getByRole('alert')).toHaveText(
    'There is already an account with this e-mail. Sign in instead.',
  )

  await page.getByLabel('E-mail').fill('new@example.com')
  await page.getByLabel('Password').press('Enter')
  await expect(
    page.getByText('We sent a code to new@example.com.'),
  ).toBeVisible()
  expect(state.codesSent).toBe(1)
  const code = page.getByLabel('Code from the e-mail')
  await expect(code).toBeFocused()
  await code.fill('111111')
  await code.press('Enter')
  await expect(page.getByRole('alert')).toContainText('The code is not right')
  await page.getByRole('button', { name: 'Send the code again' }).click()
  await expect(page.getByText('A new code is on its way.')).toBeVisible()
  expect(state.codesSent).toBe(2)
  // Nothing is counted before the address is confirmed: the account has no session yet.
  await leavePage(page)
  expect(trackedEvents).toEqual([])
  await code.fill('123456')
  await code.press('Enter')
  await expect(page.getByText('You are signed in as')).toBeVisible()
  // The sign-up itself was counted by the server when the account was made (the auth gate); the
  // browser counts only the confirmation, later.
  await leavePage(page)
  await expect.poll(() => stepsIn(trackedEvents)).toEqual(['email_confirmed'])
})

test('asks for the code when an account with an unconfirmed address signs in', async ({
  page,
}) => {
  const state = await fakeAuth(page)
  await page.goto('/account')
  await page.getByLabel('E-mail').fill('unconfirmed@example.com')
  await page.getByLabel('Password').fill('whatever it was')
  await expect(async () => {
    await page.getByLabel('Password').press('Enter')
    await expect(page.getByLabel('Code from the e-mail')).toBeVisible({
      timeout: 2000,
    })
  }).toPass()
  expect(state.codesSent).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Use another e-mail' }).click()
  await expect(page.getByLabel('Password')).toBeVisible()
})

test('signs in with Google and comes back signed in', async ({
  page,
  trackedEvents,
}) => {
  await fakeAuth(page)
  await page.goto('/account')
  await expect(async () => {
    await page.getByRole('button', { name: 'Continue with Google' }).click()
    await expect(page.getByText('You are signed in as')).toBeVisible({
      timeout: 3000,
    })
  }).toPass()
  // The one-time token does not stay in the address.
  await expect(page).toHaveURL(/\/account$/)
  await leavePage(page)
  // The funnel's first steps, once (the server keeps only the first time for an older account).
  await expect
    .poll(() => stepsIn(trackedEvents))
    .toEqual(['signed_up', 'email_confirmed'])
  // The tab's mark of the trip to Google is spent with the token.
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem('moveinly:google-sign-in'),
    ),
  ).toBeNull()
})

test('comes back from Google in the language one left in', async ({ page }) => {
  await fakeAuth(page)
  await page.goto('/cs/account?next=%2Fstyle')
  await expect(async () => {
    await page.getByRole('button', { name: 'Pokračovat přes Google' }).click()
    await expect(page).toHaveURL(/\/cs\/style$/, { timeout: 3000 })
  }).toPass()
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
})

// Security review of 2026-12-02, M2 (login CSRF): a link that carries someone else's token.
test('a token from a link, with no trip to Google from this tab, signs nobody in', async ({
  page,
}) => {
  const state = await fakeAuth(page)
  const exchanges: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (
      url.pathname.startsWith('/api/auth/') &&
      url.searchParams.has('neon_auth_session_verifier')
    )
      exchanges.push(request.url())
  })
  await page.goto('/account?neon_auth_session_verifier=from-google')
  await expect(page.getByRole('alert')).toHaveText(
    'Signing in with Google did not work. Try again, or sign in with your e-mail and password.',
  )
  await expect(page).toHaveURL(/\/account$/)
  await expect(page.getByLabel('E-mail')).toBeVisible()
  expect(exchanges).toEqual([])
  expect(state.signedIn).toBe(false)
})

test('goes on to the page it was sent from after signing in', async ({
  page,
}) => {
  await fakeAuth(page)
  await page.goto('/account?next=/projects')
  await page.getByLabel('E-mail').fill('ann@example.com')
  await page.getByLabel('Password').fill('correct horse')
  await expect(async () => {
    await page.getByLabel('Password').press('Enter')
    await expect(page).toHaveURL(/\/projects$/, { timeout: 3000 })
  }).toPass()
})

test('never goes on to another site after signing in', async ({ page }) => {
  await fakeAuth(page)
  await page.goto('/account?next=//evil.com')
  await page.getByLabel('E-mail').fill('ann@example.com')
  await page.getByLabel('Password').fill('correct horse')
  await expect(async () => {
    await page.getByLabel('Password').press('Enter')
    await expect(
      page.getByText('You are signed in as ann@example.com.'),
    ).toBeVisible({ timeout: 3000 })
  }).toPass()
  await expect(page).toHaveURL(/\/account$/)
})

test('keeps the page it was sent from through the trip to Google', async ({
  page,
}) => {
  await fakeAuth(page)
  const asked = page.waitForRequest('**/api/auth/sign-in/social')
  await page.goto('/account?next=/projects')
  // A click made while the page is still starting up can be lost: try until it takes.
  await expect(async () => {
    if (new URL(page.url()).pathname !== '/projects')
      await page
        .getByRole('button', { name: 'Continue with Google' })
        .click({ timeout: 2000 })
    await expect(page).toHaveURL(/^[^?]*\/projects$/, { timeout: 3000 })
  }).toPass()
  await expect(
    page.getByRole('link', { name: 'ann@example.com' }),
  ).toBeVisible()
  const body = (await asked).postDataJSON() as { callbackURL: string }
  const callback = new URL(body.callbackURL)
  expect(callback.searchParams.get('next')).toBe('/projects')
  // The trip's own state goes along, and is taken out of the address on the way back.
  expect(callback.searchParams.get('gs')).toMatch(/^[0-9a-f]{32}$/)
  await expect(page).toHaveURL(/\/projects$/)
})

test('works in Czech, and without the service no page says nobody is signed in', async ({
  page,
}) => {
  await page.route('**/api/auth/**', (route) => route.abort())
  const unknown =
    'Nepodařilo se ověřit, zda jste přihlášeni. Zkontrolujte připojení a zkuste to znovu.'
  await page.goto('/cs/account')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Účet')
  // Not known who is there (no account remembered here): said, not the sign-in form (bug 8).
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(unknown)
  await expect(page.getByLabel('E-mail')).toHaveCount(0)
  await page.goto('/cs/projects')
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(unknown)
  await expect(
    page.getByRole('heading', { name: 'Vaše projekty jsou ve vašem účtu' }),
  ).toHaveCount(0)
})

test('sets a new password with a code, then signs in with it', async ({
  page,
}) => {
  await fakeAuth(page)
  await page.goto('/account')
  await page.getByLabel('E-mail').fill('ann@example.com')
  await expect(async () => {
    await page.getByRole('button', { name: 'Forgot the password?' }).click()
    await expect(page.getByLabel('New password')).toBeVisible({ timeout: 2000 })
  }).toPass()
  await page.getByLabel('Code from the e-mail').fill('000000')
  await page.getByLabel('New password').fill('a brand new password')
  await page.getByLabel('New password').press('Enter')
  await expect(page.getByRole('alert')).toContainText('The code is not right')
  await page.getByLabel('Code from the e-mail').fill('123456')
  await page.getByLabel('New password').press('Enter')
  await expect(
    page.getByText('The password is changed. Sign in with the new one.'),
  ).toBeVisible()

  await page.getByLabel('Password').fill('a brand new password')
  await page.getByLabel('Password').press('Enter')
  await expect(page.getByText('You are signed in as')).toBeVisible()
})

test('offers a copy of the data and asks before deleting the account', async ({
  page,
}) => {
  const state = await fakeAuth(page)
  state.signedIn = true
  await page.route('**/api/taste', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({ json: { status: 'ok', taste: null } })
      : route.fulfill({ status: 503, json: { status: 'unavailable' } }),
  )
  await page.goto('/account')
  const data = page.getByRole('region', { name: 'Your data' })
  await expect(data).toBeVisible()

  const download = page.waitForEvent('download')
  await expect(async () => {
    await data.getByRole('button', { name: 'Download all my projects' }).click()
    await expect(download).resolves.toBeTruthy()
  }).toPass()
  expect((await download).suggestedFilename()).toBe('moveinly-export.json')

  await data.getByRole('button', { name: 'Delete my account' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('ann@example.com')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('You are signed in as')).toBeVisible()

  // The server of the test run has no account to close: the failure is said, nothing is lost.
  await data.getByRole('button', { name: 'Delete my account' }).click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete the account' })
    .click()
  await expect(page.getByRole('alert')).toContainText(
    'The account could not be deleted right now.',
  )
  await expect(page.getByText('You are signed in as')).toBeVisible()
})

test('explains why Google could not sign in to an account whose address is not confirmed', async ({
  page,
}) => {
  await fakeAuth(page)
  await page.goto('/account?error=account_not_linked')
  await expect(page.getByRole('alert')).toContainText(
    'There is already an account with this e-mail',
  )
  // The note does not stay in the address.
  await expect(page).toHaveURL(/\/account$/)
  await expect(page.getByLabel('E-mail')).toBeVisible()
})

test('the header keeps its place empty until it knows who is signed in (review of 2026-11-30)', async ({
  page,
}) => {
  let answer: () => void = () => undefined
  const asked = new Promise<void>((resolve) => {
    answer = resolve
  })
  await page.route('**/api/auth/get-session', async (route) => {
    await asked
    await route.fulfill({
      json: {
        user: { id: 'user-1', name: 'Ann', email: 'ann@example.com' },
        session: {},
      },
    })
  })
  await page.goto('/projects')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  // Signed in all along: "Sign in" never shows while the session is asked.
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeHidden()
  answer()
  await expect(
    page.getByRole('link', { name: 'ann@example.com' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeHidden()
})
