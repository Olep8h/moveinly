import { ANN, expect, test } from './fixtures'
import { watchLayoutShifts } from './support/layoutShifts'
import type { Page } from '@playwright/test'

// The buttons under the home page's steps: the guest's two, or a signed-in person's own. The page
// is prerendered, the same for everyone; the browser swaps the buttons in place once it knows.

const actions = (page: Page) => page.getByTestId('home-actions')
const logo = (page: Page) =>
  page.getByRole('banner').getByRole('link', { name: 'moveinly' })
const continueLink = (page: Page) =>
  actions(page).getByRole('link', { name: /^Continue:/ })

/** Ann has a taste profile. */
async function hasTaste(page: Page) {
  await page.route('**/api/taste', (route) =>
    route.fulfill({
      json: {
        status: 'ok',
        taste: {
          answers: { quizVersion: 1, picks: {} },
          profile: { quizVersion: 1, styles: {}, palettes: {}, materials: {} },
          updatedAt: Date.now(),
        },
      },
    }),
  )
}

/**
 * The session answers only once `release` is called: the page is seen before it knows. `asked`
 * settles when the page has asked (the app runs in the browser).
 */
async function heldSession(page: Page) {
  let release = () => {}
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  let onAsked = () => {}
  const asked = new Promise<void>((resolve) => {
    onAsked = resolve
  })
  await page.route('**/api/auth/get-session', async (route) => {
    onAsked()
    await released
    await route.fulfill({ json: { user: ANN, session: {} } })
  })
  return { release, asked }
}

/**
 * The app's scripts (built chunks, or the dev server's modules) are held back: the page is seen as
 * it is painted before React runs. Inline scripts in the page itself still run.
 */
async function heldScripts(page: Page) {
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'script') return route.fallback()
    await new Promise<never>(() => {})
  })
}

/** This browser saw Ann signed in before (as after any earlier visit). */
async function remembersAnn(page: Page) {
  await page.addInitScript((account) => {
    window.localStorage.setItem('moveinly:account', JSON.stringify(account))
  }, ANN)
}

test.describe('a guest', () => {
  test('sees the two buttons, and the logo leads home', async ({ page }) => {
    await page.goto('/')
    await expect(
      actions(page).getByRole('link', { name: 'Start with your style' }),
    ).toBeVisible()
    await expect(
      actions(page).getByRole('link', { name: 'I have an account' }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Open my projects' }),
    ).toHaveCount(0)
    expect(await logo(page).getAttribute('href')).toBe('/')
  })

  test('sees the two buttons before the app runs', async ({ page }) => {
    await heldScripts(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(
      actions(page).getByRole('link', { name: 'Start with your style' }),
    ).toBeVisible()
    await expect(
      actions(page).getByRole('link', { name: 'I have an account' }),
    ).toBeVisible()
  })

  test('while the session is asked, sees the two buttons', async ({ page }) => {
    await page.route('**/api/auth/get-session', () => {})
    await page.goto('/')
    await expect(
      actions(page).getByRole('link', { name: 'Start with your style' }),
    ).toBeVisible()
  })

  test('downloads no browser database', async ({ page }) => {
    // Dexie and the projects kept in this browser: the built chunk, or the dev server's modules.
    const projectsCode =
      /\/assets\/browserStorage-[\w-]+\.js|\/browserStorage\.ts|\/dexie\.js/
    const fetched: string[] = []
    page.on('request', (request) => {
      if (projectsCode.test(request.url())) fetched.push(request.url())
    })
    await page.goto('/')
    await expect(
      actions(page).getByRole('link', { name: 'Start with your style' }),
    ).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(fetched).toEqual([])
  })

  test("asks nothing of an account: no taste, no 'Getting started'", async ({
    page,
  }) => {
    const asked: string[] = []
    page.on('request', (request) => {
      const { pathname } = new URL(request.url())
      if (
        pathname === '/api/taste' ||
        pathname === '/api/account/getting-started'
      )
        asked.push(pathname)
    })
    await page.goto('/')
    await expect(
      actions(page).getByRole('link', { name: 'Start with your style' }),
    ).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(asked).toEqual([])
  })
})

// The box under the steps is as tall as its tallest set. A signed-in person's two buttons stand
// one above the other at every width, so the box is two buttons tall whatever the font: side by
// side, the longest pair filled the column to within 2 px, and a font a little wider (Inter after
// its fallback, on Linux) put "Continue" on a second line and moved everything under it.
for (const [path, width, height] of [
  ['/', 1280, 800],
  ['/', 400, 860],
  ['/cs', 1280, 800],
  ['/cs', 400, 860],
] as const)
  test(`${path}: the buttons' box is two buttons tall at ${width} px, for a guest too`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    // In Inter, then in its fallback (Inter never comes): the same box.
    for (const font of ['Inter', 'fallback']) {
      if (font === 'fallback')
        await page.route('**/*.woff2', (route) => route.abort())
      await page.goto(path)
      const guestFirst = actions(page).getByRole('link').first()
      await expect(guestFirst).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const box = await actions(page).boundingBox()
      const button = await guestFirst.boundingBox()
      if (!box || !button) throw new Error('no box')
      // Two rows of 36 px with the 12 px gap between them.
      expect(box.height, font).toBe(2 * 36 + 12)
      expect(button.height, font).toBe(36)
    }
  })

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('a guest sees the two buttons', async ({ page }) => {
    await page.goto('/')
    await expect(
      actions(page).getByRole('link', { name: 'Start with your style' }),
    ).toBeVisible()
    await expect(
      actions(page).getByRole('link', { name: 'I have an account' }),
    ).toBeVisible()
  })
})

test.describe('a browser that saw someone signed in', () => {
  test('is offered no guest buttons before the app runs', async ({ page }) => {
    await remembersAnn(page)
    await heldScripts(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Start with your style' }),
    ).toHaveCount(0)
  })
})

/** What the box-stability test looks for, per language (a new account: the quiz is next). */
const EN_LABELS = {
  stage: 'What this step looks like',
  startStyle: 'Start with your style',
  projects: 'Open my projects',
  continue: 'Continue: Find your style',
}
const CS_LABELS = {
  stage: 'Jak ten krok vypadá',
  startStyle: 'Začněte svým stylem',
  projects: 'Otevřít moje projekty',
  continue: 'Pokračovat: zjistěte svůj styl',
}

test.describe('a signed-in person', () => {
  test.use({ account: 'signed-in' })

  test('sees their projects and the next step, not the guest buttons', async ({
    page,
  }) => {
    await page.goto('/')
    const projects = actions(page).getByRole('link', {
      name: 'Open my projects',
    })
    await expect(projects).toBeVisible()
    expect(await projects.getAttribute('href')).toBe('/projects')
    // A new account: the quiz is next, and it comes back to the projects.
    await expect(continueLink(page)).toHaveText('Continue: Find your style')
    expect(await continueLink(page).getAttribute('href')).toBe(
      '/style?next=%2Fprojects',
    )
    await expect(
      page.getByRole('link', { name: 'Start with your style' }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('link', { name: 'I have an account' }),
    ).toHaveCount(0)
    expect(await logo(page).getAttribute('href')).toBe('/')
    // One above the other, the main one first.
    const projectsBox = await projects.boundingBox()
    const continueBox = await continueLink(page).boundingBox()
    if (!projectsBox || !continueBox) throw new Error('no box')
    expect(continueBox.y).toBe(projectsBox.y + projectsBox.height + 12)
    expect(continueBox.x).toBe(projectsBox.x)
  })

  test('in Czech too', async ({ page }) => {
    await page.goto('/cs')
    await expect(
      actions(page).getByRole('link', { name: 'Otevřít moje projekty' }),
    ).toBeVisible()
    await expect(continueLink(page)).toHaveCount(0)
    await expect(
      actions(page).getByRole('link', {
        name: 'Pokračovat: zjistěte svůj styl',
      }),
    ).toHaveAttribute('href', '/cs/style?next=%2Fprojects')
    // Not "/cs/": that address only redirects to this one.
    expect(await logo(page).getAttribute('href')).toBe('/cs')
    await expect(page.locator('a[hreflang="cs"]')).toHaveAttribute(
      'href',
      '/cs',
    )
  })

  test('with a style taken and no project, Continue goes to the editor', async ({
    page,
  }) => {
    await hasTaste(page)
    await page.goto('/')
    await expect(continueLink(page)).toHaveText('Continue: Create a project')
    expect(await continueLink(page).getAttribute('href')).toBe('/editor')
    await continueLink(page).click()
    await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
  })

  test('with "Getting started" hidden, only the projects are offered', async ({
    page,
  }) => {
    await page.route('**/api/account/getting-started', (route) =>
      route.fulfill({
        json: { status: 'ok', dismissed: true, choseFromCatalogue: false },
      }),
    )
    // No Continue is shown until both answers are in either way: wait for them, or the check proves nothing.
    const answers = Promise.all([
      page.waitForResponse('**/api/taste'),
      page.waitForResponse('**/api/account/getting-started'),
    ])
    await page.goto('/')
    await answers
    await expect(
      actions(page).getByRole('link', { name: 'Open my projects' }),
    ).toBeVisible()
    await expect(continueLink(page)).toHaveCount(0)
  })

  test('the logo leads home from other pages too', async ({ page }) => {
    await page.goto('/style')
    await expect(logo(page)).toHaveAttribute('href', '/')
  })

  for (const { path, viewport, labels } of [
    { path: '/', viewport: { width: 1280, height: 800 }, labels: EN_LABELS },
    { path: '/', viewport: { width: 400, height: 860 }, labels: EN_LABELS },
    // Czech labels are longer: a "Continue" that may wrap on a phone.
    { path: '/cs', viewport: { width: 400, height: 860 }, labels: CS_LABELS },
  ])
    test(`the buttons' box does not move once the session answers (${path}, ${viewport.width} px)`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport)
      await remembersAnn(page)
      const shifts = await watchLayoutShifts(page)
      const { release, asked } = await heldSession(page)
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The app runs in the browser and is still asking who is there: nothing is offered yet, and
      // the guest's buttons are not shown to someone this browser saw signed in.
      await asked
      await page.waitForLoadState('load')
      // A late font's swap is the fallback's business (`font-swap.spec.ts`).
      const fontsReady = await shifts.fontsReady()
      const before = await actions(page).boundingBox()
      const stage = page.getByRole('region', { name: labels.stage })
      const stageBefore = await stage.boundingBox()
      await expect(
        page.getByRole('link', { name: labels.startStyle }),
      ).toHaveCount(0)
      await expect(
        page.getByRole('link', { name: labels.projects }),
      ).toHaveCount(0)

      release()
      await expect(
        actions(page).getByRole('link', { name: labels.continue }),
      ).toBeVisible()
      expect(await actions(page).boundingBox()).toEqual(before)
      expect(await stage.boundingBox()).toEqual(stageBefore)
      const { total, entries } = await shifts.read(fontsReady)
      if (total !== null)
        expect(total, JSON.stringify(entries, null, 2)).toBeLessThan(0.01)
    })
})
