import { ANN, expect, test } from './fixtures'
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

/** One layout shift: its score, when, and what moved (Chromium only). */
interface LayoutShift {
  value: number
  time: number
  sources: { node: string; from: string; to: string }[]
}

/**
 * Records the page's layout shifts (Chromium only). `fromHere` waits for the fonts and starts the
 * window that `read` sums: `total` (null elsewhere), and `entries`, what moved, for a failure's
 * message. A late font's swap is the fallback's business (`Inter Fallback` in `styles.css`).
 */
async function watchLayoutShifts(page: Page) {
  await page.addInitScript(() => {
    const target = window as unknown as {
      __shifts: LayoutShift[] | null
    }
    target.__shifts = null
    if (!PerformanceObserver.supportedEntryTypes.includes('layout-shift'))
      return
    target.__shifts = []
    const nameOf = (node: Node | null) => {
      if (!(node instanceof Element)) return node ? node.nodeName : 'gone'
      const id = node.id ? `#${node.id}` : ''
      const testId = node.getAttribute('data-testid')
      const classes = node.getAttribute('class')?.split(/\s+/).slice(0, 4)
      const text = node.textContent.trim().slice(0, 30)
      return `${node.tagName.toLowerCase()}${id}${testId ? `[data-testid=${testId}]` : ''}${classes?.length ? `.${classes.join('.')}` : ''} "${text}"`
    }
    const rectOf = (rect: DOMRectReadOnly) =>
      `${rect.x},${rect.y} ${rect.width}x${rect.height}`
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as unknown as {
          value: number
          hadRecentInput: boolean
          startTime: number
          sources: {
            node: Node | null
            previousRect: DOMRectReadOnly
            currentRect: DOMRectReadOnly
          }[]
        }
        if (shift.hadRecentInput) continue
        target.__shifts?.push({
          value: shift.value,
          time: shift.startTime,
          sources: shift.sources.map((source) => ({
            node: nameOf(source.node),
            from: rectOf(source.previousRect),
            to: rectOf(source.currentRect),
          })),
        })
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
  let from = 0
  return {
    async fromHere() {
      from = await page.evaluate(async () => {
        await document.fonts.ready
        return performance.now()
      })
    },
    async read() {
      const all = await page.evaluate(
        () =>
          (window as unknown as { __shifts: LayoutShift[] | null }).__shifts,
      )
      const entries = all?.filter((entry) => entry.time >= from) ?? []
      return {
        total: all
          ? entries.reduce((sum, entry) => sum + entry.value, 0)
          : null,
        entries,
      }
    },
  }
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
    expect(await logo(page).getAttribute('href')).toBe('/projects')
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
    expect(await logo(page).getAttribute('href')).toBe('/cs/projects')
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

  test('the logo leads to the projects from other pages too', async ({
    page,
  }) => {
    await page.goto('/style')
    await expect(logo(page)).toHaveAttribute('href', '/projects')
  })

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 400, height: 860 },
  ])
    test(`the buttons' box does not move once the session answers (${viewport.width} px)`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport)
      await remembersAnn(page)
      const shifts = await watchLayoutShifts(page)
      const { release, asked } = await heldSession(page)
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The app runs in the browser and is still asking who is there: nothing is offered yet, and
      // the guest's buttons are not shown to someone this browser saw signed in.
      await asked
      await page.waitForLoadState('load')
      await shifts.fromHere()
      const before = await actions(page).boundingBox()
      const stage = page.getByRole('region', {
        name: 'What this step looks like',
      })
      const stageBefore = await stage.boundingBox()
      await expect(
        page.getByRole('link', { name: 'Start with your style' }),
      ).toHaveCount(0)
      await expect(
        page.getByRole('link', { name: 'Open my projects' }),
      ).toHaveCount(0)

      release()
      await expect(continueLink(page)).toHaveText('Continue: Find your style')
      expect(await actions(page).boundingBox()).toEqual(before)
      expect(await stage.boundingBox()).toEqual(stageBefore)
      const { total, entries } = await shifts.read()
      if (total !== null)
        expect(total, JSON.stringify(entries, null, 2)).toBeLessThan(0.01)
    })
})
