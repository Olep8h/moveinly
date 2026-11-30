import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

const USER = { id: 'user-1', name: 'Ann', email: 'ann@example.com' }

/** A catalogue card as `/api/catalogue` sends it. */
function card(id: string, name: string, kind: string, width: number) {
  const url = `https://www.bonami.cz/p/${id}`
  return {
    id,
    name,
    shop: 'bonami-cz',
    url,
    imageUrl: null,
    price: 1899000,
    oldPrice: null,
    currency: 'CZK',
    available: true,
    kind,
    width,
    depth: 900,
    height: 850,
    unknownSides: [],
    tier: 1,
    variantCount: 1,
    matchesStyle: false,
    affiliateUrl: `https://partner.example/?url=${encodeURIComponent(url)}`,
  }
}

const SOFAS = [
  // The profile lifts Arlo: it carries the mark.
  { ...card('arlo', 'Arlo 3-seat sofa', 'sofa', 2180), matchesStyle: true },
  card('teo', 'Teo 3-seat sofa', 'sofa', 2050),
]

/** A stored taste profile as `/api/taste` sends it. */
const STORED = { answers: {}, profile: {}, updatedAt: 1 }

/** Ann is signed in, with the taste profile `stored` (null: none yet); a saved quiz becomes it. */
async function signIn(page: Page, stored: typeof STORED | null) {
  await page.route('**/api/auth/**', (route) =>
    route.request().url().endsWith('/get-session')
      ? route.fulfill({ json: { user: USER, session: {} } })
      : route.fulfill({ status: 404, json: {} }),
  )
  const taste = { stored }
  await page.route('**/api/taste', (route) => {
    const request = route.request()
    if (request.method() === 'PUT') {
      const body = request.postDataJSON() as { answers: object }
      taste.stored = { answers: body.answers, profile: {}, updatedAt: 2 }
    }
    return route.fulfill({ json: { status: 'ok', taste: taste.stored } })
  })
}

/** The catalogue answers with two sofas; the sort of every search is kept. */
async function answerCatalogue(page: Page) {
  const sorts: string[] = []
  await page.route('**/api/catalogue/market', (route) =>
    route.fulfill({ json: { status: 'ok', market: null } }),
  )
  await page.route('**/api/catalogue', (route) => {
    sorts.push((route.request().postDataJSON() as { sort: string }).sort)
    return route.fulfill({
      json: { status: 'ok', market: 'cz', results: SOFAS, nextCursor: null },
    })
  })
  return sorts
}

/** Opens the editor with a sofa in the middle of a 5 x 3 m room and its catalogue panel. */
async function openFinder(page: Page) {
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
    .getByRole('region', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Add: Sofa', exact: true })
    .click()
  await page
    .getByRole('region', { name: 'Item' })
    .getByRole('button', { name: 'Find in catalogue' })
    .click()
  return page.getByRole('dialog', { name: 'Find in catalogue' })
}

/**
 * The sorts searched for, a repeat taken once: under React's strict mode (the dev server) a
 * search started as a page mounts is cancelled and asked again.
 */
const inTurn = (sorts: string[]) =>
  sorts.filter((sort, at) => sort !== sorts[at - 1])

const sortsOf = (scope: ReturnType<Page['getByRole']>) =>
  scope.getByRole('group', { name: 'Sort' })

test('without a taste profile: "By taste" is off, and the note leads to the quiz and back', async ({
  page,
}) => {
  await signIn(page, null)
  const sorts = await answerCatalogue(page)
  const finder = await openFinder(page)
  const panelSorts = sortsOf(finder)
  await expect(
    panelSorts.getByRole('button', { name: 'Best fit' }),
  ).toHaveAttribute('aria-pressed', 'true')
  const taste = panelSorts.getByRole('button', { name: 'By taste' })
  await expect(taste).toHaveAttribute('aria-disabled', 'true')
  await expect(taste).toHaveAccessibleDescription(
    'Take the style quiz to sort by taste',
  )
  const editorPath = new URL(page.url()).pathname
  await expect(
    finder.getByRole('link', { name: 'Take the quiz' }),
  ).toHaveAttribute('href', `/style?next=${encodeURIComponent(editorPath)}`)
  expect(inTurn(sorts)).toEqual(['fit'])

  // The page: the same note, and back to the page after the quiz.
  await page.goto('/catalog')
  await expect(page.getByTestId('catalog-card')).toHaveCount(2)
  await expect(
    page.getByTestId('catalog-card').first().getByText('Matches your style'),
  ).toBeVisible()
  const pageSorts = sortsOf(page.getByRole('main'))
  await expect(
    pageSorts.getByRole('button', { name: 'Price ↑' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(
    pageSorts.getByRole('button', { name: 'By taste' }),
  ).toHaveAttribute('aria-disabled', 'true')
  const quiz = page.getByRole('link', { name: 'Take the quiz' })
  await expect(quiz).toHaveAttribute('href', '/style?next=%2Fcatalog')

  // After the quiz, "Continue" comes back here, and the products are sorted by taste.
  await quiz.click()
  await expect(page).toHaveURL(/\/style\?next=/)
  await page.getByRole('button', { name: 'Start' }).click()
  for (let round = 1; round <= 8; round++) {
    await expect(page.getByRole('status')).toContainText(`Round ${round} of 8`)
    await page.getByRole('checkbox').first().check()
    await page
      .getByRole('button', { name: round === 8 ? 'See my style' : 'Next' })
      .click()
  }
  await page.getByRole('link', { name: 'Continue' }).click()
  await expect(page).toHaveURL(/\/catalog$/)
  await expect(
    pageSorts.getByRole('button', { name: 'By taste' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('link', { name: 'Take the quiz' })).toBeHidden()
  expect(inTurn(sorts)).toEqual(['fit', 'price-asc', 'taste'])
})

test('with a taste profile, both the panel and the page sort by taste', async ({
  page,
}) => {
  await signIn(page, STORED)
  const sorts = await answerCatalogue(page)
  const finder = await openFinder(page)
  await expect(
    sortsOf(finder).getByRole('button', { name: 'By taste' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(finder.getByTestId('catalogue-row')).toHaveCount(2)
  await expect(finder.getByRole('link', { name: 'Take the quiz' })).toBeHidden()
  // What "By taste" means, and the product it lifts (review of 2026-11-30, 2.2).
  await expect(
    finder.getByText(
      'Your style first: the colours and materials of your quiz, then the price.',
    ),
  ).toBeVisible()
  const rows = finder.getByTestId('catalogue-row')
  await expect(rows.first().getByText('Matches your style')).toBeVisible()
  await expect(rows.nth(1).getByText('Matches your style')).toBeHidden()

  await page.goto('/catalog')
  await expect(page.getByTestId('catalog-card')).toHaveCount(2)
  await expect(
    sortsOf(page.getByRole('main')).getByRole('button', { name: 'By taste' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('link', { name: 'Take the quiz' })).toBeHidden()
  expect(inTurn(sorts)).toEqual(['taste'])
})
