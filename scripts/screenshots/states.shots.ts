// Screenshots of the loading, error and empty states of /projects, /catalog and the editor (en,
// 1280 x 800), each forced through route stubs: see scripts/screenshots/playwright.config.ts.
import { fileURLToPath } from 'node:url'
import { expect, test } from '../../e2e/fixtures'
import { answer, projectsRequestOf } from '../../e2e/support/accountProjects'
import type { Page } from '@playwright/test'

const OUT = fileURLToPath(
  new URL('../../docs/reviews/2026-12-03-states/', import.meta.url),
)

test.use({ account: 'signed-in' })

/** A loading state shows only after 300 ms (`.loading-state`): wait past it, then shoot. */
async function shoot(page: Page, name: string) {
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${OUT}${name}.png` })
}

/** The account's list of projects never answers: the page stays loading. */
const holdAccount = (page: Page) =>
  page.route('**/_serverFn/**', async (route) => {
    if (projectsRequestOf(route.request())) return
    await route.fallback()
  })

/** The account cannot be reached. */
const cutAccountOff = (page: Page) =>
  page.route('**/_serverFn/**', async (route) => {
    if (projectsRequestOf(route.request()))
      return answer(route, { status: 'unavailable' })
    await route.fallback()
  })

/** The catalogue answers `results` (or never, or with an error). */
async function answerCatalogue(
  page: Page,
  how: 'hold' | 'fail' | { results: unknown[] },
) {
  await page.route('**/api/catalogue', (route) => {
    if (how === 'hold') return
    if (how === 'fail')
      return route.fulfill({ status: 503, json: { status: 'unavailable' } })
    return route.fulfill({
      json: {
        status: 'ok',
        market: 'cz',
        results: how.results,
        nextCursor: null,
      },
    })
  })
}

const ARLO = {
  id: 'bonami-cz:arlo',
  name: 'Arlo 3-seat sofa',
  shop: 'bonami-cz',
  url: 'https://www.bonami.cz/p/arlo',
  imageUrl: null,
  price: 1899000,
  oldPrice: null,
  currency: 'CZK',
  available: true,
  kind: 'sofa',
  width: 2180,
  depth: 920,
  height: 840,
  unknownSides: [],
  tier: null,
  variantCount: 1,
  matchesStyle: false,
  affiliateUrl: 'https://www.bonami.cz/p/arlo',
}

test.describe('/projects', () => {
  test('loading', async ({ page }) => {
    await holdAccount(page)
    await page.route('**/api/account/getting-started', () => undefined)
    await page.goto('/projects')
    await expect(page.getByTestId('getting-started-skeleton')).toHaveCount(1)
    await shoot(page, 'projects-loading')
  })

  test('error', async ({ page }) => {
    await cutAccountOff(page)
    await page.goto('/projects')
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
    await shoot(page, 'projects-error')
  })

  test('error: who is signed in could not be checked', async ({ page }) => {
    await page.route('**/api/auth/get-session', (route) =>
      route.abort('internetdisconnected'),
    )
    await page.goto('/projects')
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
    await shoot(page, 'projects-session-unknown')
  })

  test('empty', async ({ page }) => {
    await page.goto('/projects')
    await expect(
      page.getByRole('button', { name: 'Create your first project' }),
    ).toBeVisible()
    await shoot(page, 'projects-empty')
  })
})

test.describe('/catalog', () => {
  test('loading', async ({ page }) => {
    await answerCatalogue(page, 'hold')
    await page.goto('/catalog')
    await expect(page.getByTestId('skeleton-row').first()).toBeAttached()
    await shoot(page, 'catalog-loading')
  })

  test('error', async ({ page }) => {
    await answerCatalogue(page, 'fail')
    await page.goto('/catalog')
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
    await shoot(page, 'catalog-error')
  })

  test('empty', async ({ page }) => {
    await answerCatalogue(page, { results: [] })
    await page.goto('/catalog')
    await expect(page.getByRole('main')).toContainText('Nothing')
    await shoot(page, 'catalog-empty')
  })

  test('product view loading', async ({ page }) => {
    await answerCatalogue(page, { results: [ARLO] })
    await page.route('**/api/catalogue/product**', () => undefined)
    await page.goto('/catalog?product=bonami-cz:arlo')
    await expect(page.locator('[data-product-view] .skeleton')).toHaveCount(3)
    await shoot(page, 'catalog-product-loading')
  })
})

/** Draws a 5 x 3 m room in the middle and puts a sofa in it; the sofa is selected. */
async function sofaInRoom(page: Page) {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(x - 250, y - 150)
  await page.mouse.down()
  await page.mouse.move(x + 250, y + 150, { steps: 5 })
  await page.mouse.up()
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Sofa', exact: true })
    .click()
  return page.getByRole('region', { name: 'Item' })
}

test.describe('editor', () => {
  test('loading', async ({ page }) => {
    await holdAccount(page)
    await page.goto('/editor')
    await expect(page.locator('[aria-busy="true"]').first()).toBeVisible()
    await shoot(page, 'editor-loading')
  })

  test('error', async ({ page }) => {
    await cutAccountOff(page)
    await page.goto('/editor')
    await expect(page.getByRole('alert')).toBeVisible()
    await shoot(page, 'editor-error')
  })

  test('empty', async ({ page }) => {
    await page.goto('/editor')
    await expect(page.locator('canvas').first()).toBeVisible()
    await expect(
      page.getByRole('button', { name: /^Getting started \d\/5$/ }),
    ).toBeVisible()
    await shoot(page, 'editor-empty')
  })

  test('"Find in catalogue": loading', async ({ page }) => {
    await answerCatalogue(page, 'hold')
    const item = await sofaInRoom(page)
    await item.getByRole('button', { name: 'Find in catalogue' }).click()
    await expect(page.getByTestId('skeleton-row').first()).toBeAttached()
    await shoot(page, 'editor-finder-loading')
  })

  test('"Find in catalogue": error (offline, the panel could not be loaded)', async ({
    page,
  }) => {
    await page.route(/\/CatalogueFinder(\.tsx|-[\w-]+\.js)(\?|$)/, (route) =>
      route.abort('internetdisconnected'),
    )
    const item = await sofaInRoom(page)
    await item.getByRole('button', { name: 'Find in catalogue' }).click()
    await expect(
      page
        .getByRole('dialog', { name: 'Find in catalogue' })
        .getByRole('alert'),
    ).toBeVisible()
    await shoot(page, 'editor-finder-error')
  })

  test('"Find in catalogue": empty', async ({ page }) => {
    await answerCatalogue(page, { results: [] })
    const item = await sofaInRoom(page)
    await item.getByRole('button', { name: 'Find in catalogue' }).click()
    await expect(
      page.getByRole('dialog', { name: 'Find in catalogue' }),
    ).toContainText('Nothing')
    await shoot(page, 'editor-finder-empty')
  })
})
