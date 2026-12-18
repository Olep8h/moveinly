import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

// The logo in every page's header (the wordmark, named "moveinly"), the icons in the head and the
// web app manifest (`docs/brand/`).

const logo = (page: Page) =>
  page.getByRole('banner').getByRole('link', { name: 'moveinly', exact: true })

/** The logo is a link with a drawn wordmark in it, not the name in text. */
async function expectLogo(page: Page, href: string) {
  await expect(logo(page)).toBeVisible()
  await expect(logo(page)).toHaveAttribute('href', href)
  await expect(logo(page).locator('svg:visible')).toHaveCount(1)
  await expect(logo(page)).toHaveText('')
}

test.describe('signed out', () => {
  for (const path of ['/', '/catalog', '/account']) {
    test(`the header of ${path} has the logo, leading home`, async ({
      page,
    }) => {
      await page.goto(path)
      await expectLogo(page, '/')
    })
  }
})

test.describe('signed in', () => {
  test.use({ account: 'signed-in' })

  // Owner, 2026-12-02: the logo always leads home; the projects are the header's "Projects".
  test('the projects page has the logo, leading home', async ({ page }) => {
    await page.goto('/projects')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Your projects' }),
    ).toBeVisible()
    await expectLogo(page, '/')
  })

  for (const path of ['/', '/account', '/style', '/catalog']) {
    test(`the header of ${path} has "Projects", leading to the projects`, async ({
      page,
    }) => {
      await page.goto(path)
      const projects = page
        .getByRole('banner')
        .getByRole('link', { name: 'Projects', exact: true })
      await expect(projects).toBeVisible()
      await expect(projects).toHaveAttribute('href', '/projects')
    })
  }
})

test.describe("the editor's bar", () => {
  test.use({ account: 'signed-in' })

  // The small wordmark from 1024 px up, the symbol below; never against the Plan / 3D switch in
  // the middle of the bar.
  for (const [width, locale] of [
    [768, 'en'],
    [768, 'cs'],
    [900, 'en'],
    [900, 'cs'],
    [1280, 'en'],
    [1280, 'cs'],
  ] as const) {
    test(`has the logo, clear of the view switch (${width} px, ${locale})`, async ({
      page,
    }) => {
      const prefix = locale === 'cs' ? '/cs' : ''
      await page.setViewportSize({ width, height: 800 })
      await page.goto(`${prefix}/editor`)
      await expect(page).toHaveURL(/\/projects\/[^/]+$/)
      await expect(page.getByTestId('project-name')).toBeVisible()
      // The Czech home page is "/cs", without a slash at the end.
      await expectLogo(page, prefix || '/')

      const box = await logo(page).locator('svg:visible').boundingBox()
      expect(box && [box.width, box.height]).toEqual(
        width >= 1024 ? [93, 20] : [24, 24],
      )
      const views = page.getByRole('group', {
        name: locale === 'cs' ? 'Zobrazení' : 'View',
      })
      const switchBox = await views.boundingBox()
      const logoBox = await logo(page).boundingBox()
      expect(switchBox).not.toBeNull()
      expect(logoBox).not.toBeNull()
      if (!switchBox || !logoBox) return
      expect(switchBox.x - (logoBox.x + logoBox.width)).toBeGreaterThanOrEqual(
        8,
      )
    })
  }
})

for (const width of [1280, 400]) {
  test(`the logo's box is there before the app runs (${width} px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    // The prerendered page as it is painted: the app's scripts do not load. They are refused, not
    // held: a request held forever kept WebKit's reload below from ever reaching "load".
    await page.route('**/*', (route) =>
      route.request().resourceType() === 'script'
        ? route.abort()
        : route.fallback(),
    )
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const before = await logo(page).boundingBox()
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await page.reload()
    await expect(page.getByTestId('home-actions')).toBeVisible()
    expect(await logo(page).boundingBox()).toEqual(before)
    // The full wordmark from 640 px up, the small cut (under 120 px wide) on a phone.
    expect(before?.width).toBe(width === 1280 ? 127 : 111)
  })
}

test('the head names the icons and the manifest', async ({ page }) => {
  await page.goto('/')
  const head = page.locator('head')
  await expect(
    head.locator('link[rel="icon"][href="/favicon.svg"][type="image/svg+xml"]'),
  ).toHaveCount(1)
  await expect(
    head.locator('link[rel="icon"][href="/favicon.ico"]'),
  ).toHaveCount(1)
  await expect(
    head.locator('link[rel="apple-touch-icon"][href="/apple-touch-icon.png"]'),
  ).toHaveCount(1)
  await expect(
    head.locator('link[rel="manifest"][href="/site.webmanifest"]'),
  ).toHaveCount(1)
  await expect(
    head.locator('meta[name="theme-color"][content="#0075de"]'),
  ).toHaveCount(1)
})

test('the icons and the manifest are served with their types', async ({
  request,
}) => {
  const manifest = await request.get('/site.webmanifest')
  expect(manifest.ok()).toBe(true)
  expect(manifest.headers()['content-type']).toMatch(
    /^application\/manifest\+json\b/,
  )
  expect(await manifest.json()).toMatchObject({
    name: 'moveinly',
    short_name: 'moveinly',
    // One app wherever it is installed from, opening on the projects (not on the page it was
    // installed from).
    id: '/',
    start_url: '/projects',
    theme_color: '#0075de',
    background_color: '#ffffff',
  })

  const ico = await request.get('/favicon.ico')
  expect(ico.ok()).toBe(true)
  expect(ico.headers()['content-type']).toMatch(
    /^image\/(x-icon|vnd\.microsoft\.icon)\b/,
  )

  const svg = await request.get('/favicon.svg')
  expect(svg.headers()['content-type']).toMatch(/^image\/svg\+xml\b/)

  // iOS asks for the old name too when a link to the site is shared or saved (2026-12-18: a 404
  // in the logs): the same picture.
  const apple = await request.get('/apple-touch-icon.png')
  const precomposed = await request.get('/apple-touch-icon-precomposed.png')
  expect(precomposed.ok()).toBe(true)
  expect(precomposed.headers()['content-type']).toMatch(/^image\/png\b/)
  expect(Buffer.from(await precomposed.body()).equals(await apple.body())).toBe(
    true,
  )
})
