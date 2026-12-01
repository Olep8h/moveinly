import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

const USER = { id: 'user-1', name: 'Ann', email: 'ann@example.com' }

/** A catalogue card as `/api/catalogue` sends it. */
function card(
  id: string,
  name: string,
  kind: string,
  [width, depth, height]: [number, number | null, number],
  oldPrice: number | null = null,
) {
  const url = `https://www.bonami.cz/p/${id}`
  return {
    id,
    name,
    shop: 'bonami-cz',
    url,
    imageUrl: null,
    price: 1899000,
    oldPrice,
    currency: 'CZK',
    available: true,
    kind,
    width,
    depth,
    height,
    unknownSides: depth === null ? ['depth'] : [],
    tier: null,
    variantCount: 1,
    matchesStyle: false,
    affiliateUrl: `https://partner.example/?url=${encodeURIComponent(url)}`,
  }
}

const SOFAS = [
  card('arlo', 'Arlo 3-seat sofa', 'sofa', [2180, 920, 840], 2449000),
  card('malmo', 'Malmö sofa bed', 'sofa_bed', [2100, null, 900]),
]
const BEDS = [card('nora', 'Nora bed', 'bed', [1700, 2150, 1000])]

/** Ann is signed in, without a taste profile. */
async function signIn(page: Page) {
  await page.route('**/api/auth/**', (route) =>
    route.request().url().endsWith('/get-session')
      ? route.fulfill({ json: { user: USER, session: {} } })
      : route.fulfill({ status: 404, json: {} }),
  )
  await page.route('**/api/taste', (route) =>
    route.fulfill({ json: { status: 'ok', taste: null } }),
  )
}

interface SearchBody {
  kinds: string[]
  sort: string
  palettes?: string[]
  place?: unknown
}

/** The catalogue answers by the kinds asked for; every search's body is kept. */
async function answerCatalogue(page: Page) {
  const bodies: SearchBody[] = []
  await page.route('**/api/catalogue/market', (route) =>
    route.fulfill({ json: { status: 'ok', market: null } }),
  )
  await page.route('**/api/catalogue', (route) => {
    const body = route.request().postDataJSON() as SearchBody
    expect(route.request().headers()['x-owner-id']).toBe(USER.id)
    bodies.push(body)
    return route.fulfill({
      json: {
        status: 'ok',
        market: 'cz',
        results: body.kinds.includes('bed') ? BEDS : SOFAS,
        nextCursor: null,
      },
    })
  })
  return bodies
}

/** Records what is written to the account's getting-started flags. */
async function flagWrites(page: Page) {
  const sent: unknown[] = []
  await page.route('**/api/account/getting-started', (route) => {
    const request = route.request()
    if (request.method() === 'PUT') sent.push(request.postDataJSON())
    return route.fulfill({
      json: {
        status: 'ok',
        dismissed: false,
        choseFromCatalogue: request.method() === 'PUT',
      },
    })
  })
  return sent
}

const cards = (page: Page) => page.getByTestId('catalog-card')

test('kind tiles switch the list; sort and filters live in the address', async ({
  page,
}) => {
  await signIn(page)
  const bodies = await answerCatalogue(page)
  await page.goto('/catalog')

  await expect(
    page.getByRole('heading', { name: 'What are you furnishing?' }),
  ).toBeVisible()
  await expect(cards(page)).toHaveCount(2)
  const arlo = cards(page).filter({ hasText: 'Arlo 3-seat sofa' })
  await expect(arlo.getByText('218 × 92 × 84 cm')).toBeVisible()
  await expect(arlo.getByText("the shop's price before the sale")).toBeVisible()
  await expect(
    arlo.getByRole('link', { name: 'Open in the shop, partner link' }),
  ).toHaveAttribute('rel', 'sponsored noopener noreferrer')
  await expect(
    page.getByText('Delivery only to Czechia and Slovakia'),
  ).toBeVisible()
  expect(bodies[0]).toMatchObject({
    kinds: ['sofa', 'sofa_bed'],
    sort: 'price-asc',
  })
  expect(bodies[0].place).toBeUndefined()

  const kinds = page.getByRole('group', { name: 'What are you furnishing?' })
  await expect(
    kinds.getByRole('button', { name: 'Sofa', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await kinds.getByRole('button', { name: 'Double bed' }).click()
  await expect(page).toHaveURL(/kind=bed/)
  await expect(cards(page)).toHaveCount(1)
  await expect(cards(page).first()).toContainText('Nora bed')

  await page.getByRole('button', { name: 'Price ↓' }).click()
  await expect(page).toHaveURL(/sort=price-desc/)
  await page.getByRole('button', { name: /^Filters/ }).click()
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await expect(page).toHaveURL(/palette=/)
  await expect(
    page
      .getByRole('list', { name: 'Filters in use' })
      .getByRole('button', { name: 'Remove the filter: Light' }),
  ).toBeVisible()

  await page.reload()
  await expect(
    kinds.getByRole('button', { name: 'Double bed' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Price ↓' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(
    page.getByRole('button', { name: 'Remove the filter: Light' }),
  ).toBeVisible()
  await expect(cards(page)).toHaveCount(1)
  expect(bodies.at(-1)).toMatchObject({
    kinds: ['bed'],
    sort: 'price-desc',
    palettes: ['light'],
  })
})

test('an address edited by hand opens the defaults, not an error', async ({
  page,
}) => {
  await signIn(page)
  const bodies = await answerCatalogue(page)
  await page.goto('/catalog?sort=nope&kind=sofa%20bed&minPrice=-5')
  await expect(cards(page)).toHaveCount(2)
  expect(bodies[0]).toMatchObject({
    kinds: ['sofa', 'sofa_bed'],
    sort: 'price-asc',
  })
  expect(bodies[0]).not.toHaveProperty('minPrice')
})

test('put on a plan: choose a project, and the editor shows the item with its product', async ({
  page,
}) => {
  await signIn(page)
  await answerCatalogue(page)
  const sent = await flagWrites(page)
  // A project in this browser.
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()

  await page.goto('/catalog')
  await cards(page)
    .filter({ hasText: 'Arlo 3-seat sofa' })
    .getByRole('button', { name: 'Put on a plan' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Put on a plan' })
  await dialog.getByRole('button', { name: /My apartment/ }).click()

  await expect(page).toHaveURL(/\/projects\//)
  const item = page.getByRole('region', { name: 'Item' })
  await expect(item.getByTestId('item-product-name')).toHaveText(
    'Arlo 3-seat sofa',
  )
  // "Choose one from the catalogue" is ticked for the account.
  await expect.poll(() => sent).toEqual([{ choseFromCatalogue: true }])
  // One step: undo takes the item away with its product.
  await page.getByRole('application', { name: 'Floor plan canvas' }).focus()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(item).toBeHidden()
})

test('put on a plan: a new project', async ({ page }) => {
  await signIn(page)
  await answerCatalogue(page)
  await page.goto('/catalog')
  await cards(page)
    .filter({ hasText: 'Malmö sofa bed' })
    .getByRole('button', { name: 'Put on a plan' })
    .click()
  await page
    .getByRole('dialog', { name: 'Put on a plan' })
    .getByRole('button', { name: 'New project' })
    .click()
  await expect(page).toHaveURL(/\/projects\//)
  await expect(
    page.getByRole('region', { name: 'Item' }).getByTestId('item-product-name'),
  ).toHaveText('Malmö sofa bed')
})

test('a guest is invited to sign in and come back', async ({ page }) => {
  await page.goto('/catalog?kind=bed')
  const link = page.getByRole('main').getByRole('link', { name: 'Sign in' })
  await expect(link).toBeVisible()
  expect(await link.getAttribute('href')).toMatch(
    /\/account\?next=%2Fcatalog%3Fkind%3Dbed/,
  )
})

test('a next page refused for too many searches is asked for again only by "Try again"', async ({
  page,
}) => {
  await signIn(page)
  await page.route('**/api/catalogue/market', (route) =>
    route.fulfill({ json: { status: 'ok', market: null } }),
  )
  const firstPage = Array.from({ length: 24 }, (_, at) =>
    card(`sofa-${at}`, `Sofa ${at}`, 'sofa', [2000, 900, 800]),
  )
  let nextPageAsks = 0
  let refuse = true
  await page.route('**/api/catalogue', (route) => {
    const body = route.request().postDataJSON() as { cursor?: string }
    if (body.cursor === undefined)
      return route.fulfill({
        json: {
          status: 'ok',
          market: 'cz',
          results: firstPage,
          nextCursor: 'c2',
        },
      })
    nextPageAsks += 1
    return refuse
      ? route.fulfill({ status: 429, json: { status: 'too-many' } })
      : route.fulfill({
          json: {
            status: 'ok',
            market: 'cz',
            results: [card('last', 'Last sofa', 'sofa', [2000, 900, 800])],
            nextCursor: null,
          },
        })
  })
  await page.goto('/catalog')
  await expect(cards(page).first()).toBeVisible()
  await page.mouse.wheel(0, 20_000)

  const message = page.getByText(
    'Too many searches in a minute. Try again in a moment.',
  )
  await expect(message).toBeVisible()
  // A while for a loop to show itself.
  await page.waitForTimeout(1000)
  expect(nextPageAsks).toBe(1)
  const asked = nextPageAsks

  refuse = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(message).toBeHidden()
  expect(nextPageAsks).toBe(asked + 1)
  await page.mouse.wheel(0, 20_000)
  await expect(page.getByText('Last sofa')).toBeVisible()
})
