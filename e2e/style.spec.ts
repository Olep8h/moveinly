import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

const USER = { id: 'user-1', name: 'Ann', email: 'ann@example.com' }

/** What the stand-in server works out from any answers. */
const PROFILE = {
  quizVersion: 1,
  styles: {
    scandinavian: 1,
    japandi: 0,
    minimal: 0,
    'mid-century': 0,
    industrial: 0,
    boho: 0,
    classic: 0,
    rustic: 0.5,
  },
  palettes: { light: 1, neutral: 0, warm: 0, dark: 0, colourful: 0 },
  materials: {},
}

/** Ann is signed in. `/api/taste` is answered here: the server cannot see this stand-in session. */
async function signedIn(
  page: Page,
  options: {
    stored?: unknown
    /** The answer to the `count`th save; a successful one is what the server holds from then on. */
    put?: (count: number) => {
      status?: number
      json: { status: string; taste?: unknown }
    }
    /** Holds the answer to a read of the profile, read as it is when the request arrives. */
    holdGet?: () => Promise<void> | undefined
  } = {},
) {
  await page.route('**/api/auth/**', (route) =>
    route.request().url().endsWith('/get-session')
      ? route.fulfill({ json: { user: USER, session: {} } })
      : route.fulfill({ status: 404, json: {} }),
  )
  const sent: { answers: { picks: Record<string, string[]> } }[] = []
  let stored = options.stored ?? null
  await page.route('**/api/taste', async (route) => {
    const request = route.request()
    expect(request.headers()['x-owner-id']).toBe(USER.id)
    if (request.method() === 'GET') {
      const taste = stored
      await options.holdGet?.()
      return route.fulfill({ json: { status: 'ok', taste } })
    }
    if (request.method() === 'PUT') {
      const body = request.postDataJSON() as (typeof sent)[number]
      sent.push(body)
      if (options.put) {
        const answer = options.put(sent.length)
        if ((answer.status ?? 200) === 200) stored = answer.json.taste ?? null
        return route.fulfill(answer)
      }
      stored = {
        answers: body.answers,
        profile: PROFILE,
        updatedAt: Date.now(),
      }
      return route.fulfill({ json: { status: 'ok', taste: stored } })
    }
    return route.fulfill({ status: 405, json: { status: 'invalid' } })
  })
  return { sent }
}

async function start(page: Page) {
  await page.goto('/style')
  await expect(async () => {
    await page.getByRole('button', { name: 'Start' }).click()
    await expect(page.getByRole('status')).toContainText('Round 1 of 8', {
      timeout: 2000,
    })
  }).toPass()
}

/** Picks the first photo of every round from `from` on and goes on; the last round is finished too. */
async function pickThrough(page: Page, from = 1) {
  for (let round = from; round <= 8; round++) {
    await expect(page.getByRole('status')).toContainText(`Round ${round} of 8`)
    await page.getByRole('checkbox').first().check()
    await page
      .getByRole('button', { name: round === 8 ? 'See my style' : 'Next' })
      .click()
  }
}

test('signed out takes the quiz, and the result is saved by the sign-in it leads to', async ({
  page,
}) => {
  await start(page)
  await pickThrough(page)
  await expect(
    page.getByRole('list', { name: 'Leading styles' }),
  ).toContainText('%')
  await expect(
    page.getByText('Create an account to keep your style.'),
  ).toBeVisible()
  const create = page.getByRole('link', { name: 'Create account' })
  // The claim travels in the address of the account page, not in the tab.
  expect(await create.getAttribute('href')).toMatch(
    /\/account\?(?=.*mode=sign-up)(?=.*next=(%2F|\/)style)(?=.*keep=taste)/,
  )

  // Ann signs in on the account page the button leads to.
  const { sent } = await signedIn(page)
  await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/style$/)
  await expect(page.getByRole('button', { name: 'Retake' })).toBeVisible()
  await expect(page.getByText('Create an account to keep')).toBeHidden()
  expect(sent).toHaveLength(1)
  expect(Object.keys(sent[0].answers.picks)).toHaveLength(8)
})

test('a result taken signed out is not saved by a sign-in it did not lead to', async ({
  page,
}) => {
  await start(page)
  await pickThrough(page)
  await expect(
    page.getByText('Create an account to keep your style.'),
  ).toBeVisible()

  const { sent } = await signedIn(page)
  await page.goto('/account')
  await expect(
    page.getByRole('link', { name: 'Take the style quiz' }),
  ).toBeVisible()
  expect(sent).toHaveLength(0)
})

// Review of 2026-11-30: the claim was a flag of the tab, so any later sign-in in it took the result.
test('a result claimed and left is not saved by a later sign-in from the header', async ({
  page,
}) => {
  await start(page)
  await pickThrough(page)
  await expect(
    page.getByText('Create an account to keep your style.'),
  ).toBeVisible()
  // The person follows "Create account", then leaves without signing in.
  await page.getByRole('link', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/account\?/)
  // The account page has settled (nobody is signed in) before the person leaves it.
  await expect(page.getByLabel('E-mail')).toBeVisible()
  await page.goto('/style')

  // Someone signs in later in this tab, from the header.
  const { sent } = await signedIn(page)
  await page.reload()
  await page.getByRole('link', { name: USER.email }).click()
  await expect(page).toHaveURL(/\/account$/)
  await expect(page.getByText('You are signed in as')).toBeVisible()
  await page.goto('/style')
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible()
  expect(sent).toHaveLength(0)
})

// Review of 2026-11-30: a failed save of the kept result used to drop it silently.
test('a kept result whose save fails is kept, said so, and saved by a later check', async ({
  page,
}) => {
  await start(page)
  await pickThrough(page)
  await expect(
    page.getByText('Create an account to keep your style.'),
  ).toBeVisible()

  let isDown = true
  let releaseRead = () => {}
  const isReadReleased = new Promise<void>((resolve) => {
    releaseRead = resolve
  })
  const { sent } = await signedIn(page, {
    put: () =>
      isDown
        ? { status: 503, json: { status: 'unavailable' } }
        : {
            json: {
              status: 'ok',
              taste: {
                answers: sent[0].answers,
                profile: PROFILE,
                updatedAt: 1,
              },
            },
          },
    // CI of 2026-12-02: after the reload the page reads the profile while the retry saves it. A
    // read that reached the server before the save says "none yet"; here it answers only once the
    // saved style is shown, which used to put the saved style out of the page.
    holdGet: () => (isDown ? undefined : isReadReleased),
  })
  await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/style$/)
  await expect(
    page.getByText('Your style is not saved to your account yet.'),
  ).toBeVisible()

  isDown = false
  const read = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/taste') &&
      response.request().method() === 'GET',
  )
  await page.reload()
  await expect(page.getByRole('button', { name: 'Retake' })).toBeVisible()
  await expect(
    page.getByText('Your style is not saved to your account yet.'),
  ).toBeHidden()
  expect(sent.length).toBeGreaterThanOrEqual(2)

  // The late "none yet" leaves the saved style on the page.
  releaseRead()
  await (await read).finished()
  await expect(page.getByRole('button', { name: 'Retake' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start' })).toBeHidden()
})

test('takes the quiz and sees the result', async ({ page }) => {
  const { sent } = await signedIn(page)
  await start(page)
  await expect(page.getByRole('group')).toContainText('Living room')
  await pickThrough(page)

  await expect(page.getByRole('heading', { name: 'Your style' })).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Leading styles' }),
  ).toContainText('%')
  await expect(page.getByRole('button', { name: 'Retake' })).toBeVisible()
  await expect(page.getByText('Not saved.')).toBeHidden()
  expect(sent).toHaveLength(1)
  expect(Object.keys(sent[0].answers.picks)).toHaveLength(8)
})

test('refuses a third pick and keeps picks when going back', async ({
  page,
}) => {
  await signedIn(page)
  await start(page)
  const photos = page.getByRole('checkbox')
  await photos.nth(0).check()
  await photos.nth(1).check()
  await photos.nth(2).click()
  await expect(page.getByText('You can pick two at most.')).toBeVisible()
  await expect(photos.nth(2)).not.toBeChecked()
  await expect(photos.nth(0)).toBeChecked()

  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('status')).toContainText('Round 2 of 8')
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled()
  await page.getByRole('checkbox').nth(3).check()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('status')).toContainText('Round 1 of 8')
  await expect(photos.nth(0)).toBeChecked()
  await expect(photos.nth(1)).toBeChecked()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('checkbox').nth(3)).toBeChecked()
})

test('shows the stored profile on return', async ({ page }) => {
  const picks = {
    L1: ['scandinavian-pexels-9565782'],
    L2: ['rustic-pexels-9899840'],
    L3: ['scandinavian-pexels-10767386'],
    L4: ['rustic-pexels-35433980'],
    L5: ['scandinavian-pexels-19866414'],
    L6: ['rustic-unsplash-G8kRVwlZK3Q'],
    B: ['scandinavian-pexels-3705536'],
    K: ['scandinavian-pexels-19966790'],
  }
  const styles = {
    scandinavian: 1,
    japandi: 0,
    minimal: 0,
    'mid-century': 0,
    industrial: 0,
    boho: 0,
    classic: 0,
    rustic: 0.58,
  }
  await signedIn(page, {
    stored: {
      answers: { quizVersion: 1, picks },
      profile: {
        quizVersion: 1,
        styles,
        palettes: {
          light: 0.6,
          neutral: 0.4,
          warm: 0.1,
          dark: 0,
          colourful: 0,
        },
        materials: { 'light-wood': 0.8, fabric: 0.5, wood: 0.3 },
      },
      updatedAt: Date.now(),
    },
  })
  await page.goto('/style')
  const leading = page.getByRole('list', { name: 'Leading styles' })
  await expect(leading).toContainText('Scandinavian')
  await expect(leading).toContainText('100%')
  await expect(leading).toContainText('Rustic')
  await expect(leading).toContainText('58%')
  await expect(page.getByText('Light, Neutral')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Retake' })).toBeVisible()
  await page.getByRole('button', { name: 'Retake' }).click()
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible()
})

test('shows the result when saving fails and saves on retry', async ({
  page,
}) => {
  const { sent } = await signedIn(page, {
    put: (count) =>
      count === 1
        ? { status: 503, json: { status: 'unavailable' } }
        : {
            json: {
              status: 'ok',
              taste: { answers: sent[1].answers, profile: {}, updatedAt: 1 },
            },
          },
  })
  await start(page)
  await pickThrough(page)
  await expect(page.getByText('Not saved.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Leading styles' })).toBeVisible()
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('Not saved.')).toBeHidden()
  expect(sent).toHaveLength(2)
  expect(sent[1]).toEqual(sent[0])
})

test('a round can be done with the keyboard only', async ({
  page,
  browserName,
}) => {
  // Safari moves to buttons with Option+Tab: Tab alone skips them (a setting of macOS).
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  await signedIn(page)
  await start(page)
  await page.getByRole('checkbox').first().focus()
  await page.keyboard.press('Space')
  await expect(page.getByRole('checkbox').first()).toBeChecked()
  const next = page.getByRole('button', { name: 'Next' })
  for (let i = 0; i < 8; i++) {
    if (await next.evaluate((el) => el === document.activeElement)) break
    await page.keyboard.press(tab)
  }
  await expect(next).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toContainText('Round 2 of 8')
})

test('says when another account is signed in', async ({ page }) => {
  await signedIn(page, {
    put: () => ({ status: 409, json: { status: 'other-user' } }),
  })
  await start(page)
  await pickThrough(page)
  await expect(page.getByText('Another account is signed in')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeHidden()
})

test('works in Czech', async ({ page }) => {
  await page.goto('/cs/style')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Váš styl')
  await expect(page.getByRole('button', { name: 'Začít' })).toBeVisible()
})

test('the account page offers the quiz, then names the style', async ({
  page,
}) => {
  await signedIn(page)
  await page.goto('/account')
  const offer = page.getByRole('link', { name: 'Take the style quiz' })
  await expect(offer).toBeVisible()
  expect(await offer.getAttribute('href')).toMatch(/\/style$/)
})

test('the account page names the stored style', async ({ page }) => {
  await signedIn(page, {
    stored: {
      answers: { quizVersion: 1, picks: {} },
      profile: {
        quizVersion: 1,
        styles: {
          scandinavian: 1,
          japandi: 0,
          minimal: 0,
          'mid-century': 0,
          industrial: 0,
          boho: 0,
          classic: 0,
          rustic: 0.58,
        },
        palettes: { light: 1, neutral: 0, warm: 0, dark: 0, colourful: 0 },
        materials: {},
      },
      updatedAt: 1,
    },
  })
  await page.goto('/account')
  await expect(page.getByText('Your style: Scandinavian, Rustic')).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Retake the style quiz' }),
  ).toBeVisible()
})

test('the projects page leads to the quiz when signed in', async ({ page }) => {
  await page.goto('/projects')
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Your style', exact: true }),
  ).toHaveCount(0)
  await signedIn(page)
  await page.reload()
  const link = page.getByRole('link', { name: 'Your style', exact: true })
  await expect(link).toBeVisible()
  expect(await link.getAttribute('href')).toMatch(/\/style$/)
})

test('stops the quiz when another account signs in meanwhile, and never saves under it', async ({
  page,
}) => {
  await page.clock.install()
  let user = USER
  await page.route('**/api/auth/**', (route) =>
    route.request().url().endsWith('/get-session')
      ? route.fulfill({ json: { user, session: {} } })
      : route.fulfill({ status: 404, json: {} }),
  )
  const owners: string[] = []
  await page.route('**/api/taste', (route) => {
    const owner = route.request().headers()['x-owner-id']
    if (route.request().method() === 'PUT') owners.push(owner)
    return route.fulfill({ json: { status: 'ok', taste: null } })
  })
  await start(page)
  await page.getByRole('checkbox').first().check()

  // In another tab Bob signs in; this tab learns it when it is looked at again.
  user = { id: 'user-2', name: 'Bob', email: 'bob@example.com' }
  await page.clock.fastForward(61_000)
  // TanStack Query listens on window for the page being looked at again.
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByText('Another account is signed in')).toBeVisible()
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  expect(owners).toEqual([])
})

test('tells a screen reader which round it is, and where the result is', async ({
  page,
}) => {
  await signedIn(page)
  await start(page)
  // One live region for the whole quiz: a region that is new each round is not read out.
  const status = page.getByRole('status')
  await expect(status).toHaveText('Round 1 of 8 · Living room')
  await status.evaluate((element) => element.setAttribute('data-kept', 'yes'))
  await page.getByRole('checkbox').first().check()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(status).toHaveText('Round 2 of 8 · Living room')
  await expect(status).toHaveAttribute('data-kept', 'yes')

  await pickThrough(page, 2)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})
