import { expect, test } from './fixtures'
import { openFurnitureRoom } from './support/editorPanels'
import { answerProducts, productDetail } from './support/catalogueProduct'
import { leavePage } from './support/visit'
import type { Page } from '@playwright/test'

const USER = { id: 'user-1', name: 'Ann', email: 'ann@example.com' }

/** A catalogue card as `/api/catalogue` sends it. */
function card(
  id: string,
  name: string,
  [width, depth, height]: [number, number | null, number],
) {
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
    kind: 'sofa',
    width,
    depth,
    height,
    unknownSides: depth === null ? ['depth'] : [],
    tier: depth === null ? 2 : 1,
    variantCount: 1,
    matchesStyle: false,
    affiliateUrl: `https://partner.example/?url=${encodeURIComponent(url)}`,
  }
}

// The sofa stands in the middle of a 5 x 3 m room: 500 cm of width is its place.
const CARDS = [
  card('arlo', 'Arlo 3-seat sofa', [2180, 920, 840]),
  card('teo', 'Teo 3-seat sofa', [2050, 880, 860]),
  card('oslo', 'Oslo 2-seat sofa', [1760, 860, 780]),
  card('nora', 'Nora sofa, bouclé', [4990, 950, 800]),
  card('malmo', 'Malmö sofa bed', [2100, null, 900]),
  // The server let it through; the browser knows better.
  card('giant', 'Giant corner sofa', [5600, 950, 800]),
]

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

/**
 * The catalogue answers; while `refusal` is set, every search gets that answer instead (a
 * search may be asked twice: under React's strict mode a search started on mount is repeated).
 */
async function answerCatalogue(page: Page) {
  const control: { refusal: { status: number; json: unknown } | null } = {
    refusal: null,
  }
  await page.route('**/api/catalogue/market', (route) =>
    route.fulfill({ json: { status: 'ok', market: null } }),
  )
  await page.route('**/api/catalogue', (route) => {
    const body = route.request().postDataJSON() as { outside?: boolean }
    expect(route.request().headers()['x-owner-id']).toBe(USER.id)
    if (control.refusal) return route.fulfill(control.refusal)
    return route.fulfill({
      json: {
        status: 'ok',
        market: 'cz',
        results: body.outside === true ? [] : CARDS,
        nextCursor: null,
      },
    })
  })
  return control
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

/** Opens the editor with a sofa in the middle of a 5 x 3 m room; the sofa is selected. */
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

const finderOf = (page: Page) =>
  page.getByRole('dialog', { name: 'Find in catalogue' })

test('while the first page loads, the panel shows at least eight skeleton rows', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await signIn(page)
  await page.route('**/api/catalogue/market', (route) =>
    route.fulfill({ json: { status: 'ok', market: null } }),
  )
  // The search never answers in this test: the list stays loading.
  await page.route('**/api/catalogue', () => undefined)
  const item = await sofaInRoom(page)
  await item.getByRole('button', { name: 'Find in catalogue' }).click()
  // The panel itself, not the frame that stands in until its code is there.
  await expect(
    finderOf(page).getByRole('group', { name: 'Sort' }),
  ).toBeVisible()
  const rows = finderOf(page).getByTestId('skeleton-row')
  await expect(rows).toHaveCount(8)
  expect((await rows.first().boundingBox())?.height).toBe(132)
  // Cut at the panel's bottom: no scroll bar that would go when the results come.
  const scrolls = await rows.first().evaluate((row) => {
    const list = row.closest('[data-wheel-scroll]')
    return list ? list.scrollHeight > list.clientHeight : null
  })
  expect(scrolls).toBe(false)
})

test('lists products by how they fit the place', async ({ page }) => {
  await signIn(page)
  await answerCatalogue(page)
  const item = await sofaInRoom(page)
  await item.getByRole('button', { name: 'Find in catalogue' }).click()

  const finder = finderOf(page)
  await expect(finder.getByRole('heading', { name: 'Fits · 3' })).toBeVisible()
  await expect(finder.getByRole('heading', { name: 'Snug · 1' })).toBeVisible()
  await expect(
    finder.getByRole('heading', { name: 'Size not stated · 1' }),
  ).toBeVisible()
  await expect(finder.getByText('Width', { exact: true })).toBeVisible()
  await expect(finder.getByText('up to 500 cm')).toBeVisible()
  await expect(
    finder.getByText('Delivery only to Czechia and Slovakia'),
  ).toBeVisible()
  await expect(finder.getByRole('status')).toContainText(
    'Products: 5. Fit: 3, snug: 1',
  )
  // The country is not switched here: the header says whose prices, and leads to the account page.
  await expect(finder.getByRole('group', { name: 'Country' })).toHaveCount(0)
  await expect(finder.getByText('Prices for Czechia')).toBeVisible()
  await expect(
    finder.getByRole('link', { name: 'Change the country for prices' }),
  ).toHaveAttribute('href', /^\/account\?next=%2F.+&focus=country$/)

  // What does not fit waits behind the switch.
  await expect(finder.getByText('Giant corner sofa')).toBeHidden()
  // One switch with a label that stays put: the screen reader says on or off.
  const notFitting = finder.getByRole('switch', {
    name: 'Show what does not fit (1)',
  })
  await expect(notFitting).toHaveAttribute('aria-checked', 'false')
  await notFitting.click()
  await expect(notFitting).toHaveAttribute('aria-checked', 'true')
  await expect(
    finder.getByRole('heading', { name: 'Does not fit · 1' }),
  ).toBeVisible()
  await expect(finder.getByText('Giant corner sofa')).toBeVisible()
  await expect(finder.getByText('Does not fit · 60 cm too wide')).toBeVisible()

  // Every row has its own "Choose"; Enter on a row opens its details (owner, 2026-11-30).
  const rows = finder.getByTestId('catalogue-row')
  await expect(rows).toHaveCount(6)
  await expect(rows.first()).toHaveAccessibleDescription('Enter: details')
  await expect(
    rows.first().getByRole('button', { name: 'Choose' }),
  ).toBeVisible()
  await expect(
    rows.nth(1).getByRole('link', { name: /Open in the shop/ }),
  ).toHaveAttribute('rel', 'sponsored noopener noreferrer')

  // Arrows move between the rows; Escape closes and the focus is back on the item.
  await rows.first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(rows.nth(1)).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(rows.first()).toBeFocused()
  await page.keyboard.press('End')
  await expect(rows.last()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(finder).toBeHidden()
  await expect(
    item.getByRole('button', { name: 'Find in catalogue' }),
  ).toBeFocused()
})

test('"Nothing found? Tell us" in the panel opens the form about a missing kind', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await signIn(page)
  await page.route('**/api/catalogue/market', (route) =>
    route.fulfill({ json: { status: 'ok', market: null } }),
  )
  await page.route('**/api/catalogue', (route) =>
    route.fulfill({
      json: { status: 'ok', market: 'cz', results: [], nextCursor: null },
    }),
  )
  const item = await sofaInRoom(page)
  await item.getByRole('button', { name: 'Find in catalogue' }).click()
  const link = finderOf(page).getByRole('button', {
    name: 'Nothing found? Tell us',
  })
  await link.click()

  const form = page.getByRole('dialog', { name: "Tell us what's missing" })
  await expect(
    form.getByRole('radio', {
      name: 'A kind of furniture or a function is missing',
    }),
  ).toBeChecked()
  // Escape closes the form only; the panel stays, and the focus is back on the link.
  await page.keyboard.press('Escape')
  await expect(form).toBeHidden()
  await expect(finderOf(page)).toBeVisible()
  await expect(link).toBeFocused()
})

test('K and the menu open it', async ({ page }) => {
  await signIn(page)
  await answerCatalogue(page)
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Sofa', exact: true })
    .focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('k')

  const finder = finderOf(page)
  await expect(finder).toBeVisible()
  await finder.getByRole('button', { name: 'Close' }).click()
  await expect(finder).toBeHidden()

  await page.getByRole('application', { name: 'Floor plan canvas' }).focus()
  await page.keyboard.press('Shift+F10')
  await page.getByRole('menuitem', { name: 'Find in catalogue' }).click()
  await expect(finder).toBeVisible()
})

test('the menu offers "Find in catalogue" only for kinds the catalogue has', async ({
  page,
}) => {
  await signIn(page)
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await openFurnitureRoom(page, 'Other')
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Plant', exact: true })
    .focus()
  await page.keyboard.press('Enter')

  await page.getByRole('application', { name: 'Floor plan canvas' }).focus()
  await page.keyboard.press('Shift+F10')
  const find = page.getByRole('menuitem', { name: 'Find in catalogue' })
  await expect(find).toBeDisabled()
  await expect(find).toHaveAccessibleDescription(
    'Nothing of this kind in the catalogue yet',
  )
  await expect(
    page.getByRole('menuitem', { name: /Duplicate/ }),
  ).not.toBeDisabled()
})

test('too many searches: says so, and tries again', async ({ page }) => {
  await signIn(page)
  const catalogue = await answerCatalogue(page)
  catalogue.refusal = { status: 429, json: { status: 'too-many' } }
  const item = await sofaInRoom(page)
  await item.getByRole('button', { name: 'Find in catalogue' }).click()

  const finder = finderOf(page)
  await expect(
    finder.getByText('Too many searches in a minute. Try again in a moment.'),
  ).toBeVisible()
  catalogue.refusal = null
  await finder.getByRole('button', { name: 'Try again' }).click()
  await expect(finder.getByRole('heading', { name: 'Fits · 3' })).toBeVisible()
})

test('shows the ghost of a product, chooses it, and the message undoes it', async ({
  page,
  trackedEvents,
}) => {
  await signIn(page)
  await answerCatalogue(page)
  const sent = await flagWrites(page)
  const item = await sofaInRoom(page)
  await item.getByRole('button', { name: 'Find in catalogue' }).click()

  const finder = finderOf(page)
  const rows = finder.getByTestId('catalogue-row')
  const ghost = page.getByTestId('catalogue-ghost')
  await expect(rows.first()).toBeVisible()
  await expect(ghost).toBeHidden()

  // The pointer on a row: the product at its size where the sofa stands; off it, gone.
  await rows.first().hover()
  await expect(ghost).toHaveText('218 × 92 cm')
  await finder.getByRole('heading', { name: 'Find in catalogue' }).hover()
  await expect(ghost).toBeHidden()

  // The focus on a row shows it too.
  await rows.nth(1).focus()
  await expect(ghost).toHaveText('205 × 88 cm')

  await rows.first().getByRole('button', { name: 'Choose' }).click()
  await expect(finder).toBeHidden()
  await expect(ghost).toBeHidden()
  await expect(item.getByTestId('item-product-name')).toHaveText(
    'Arlo 3-seat sofa',
  )
  await expect(
    item.getByRole('button', { name: 'Find another in the catalogue' }),
  ).toBeFocused()
  // "Choose one from the catalogue" is ticked for the account, and the funnel's step is sent once.
  await expect.poll(() => sent).toEqual([{ choseFromCatalogue: true }])
  await leavePage(page)
  await expect
    .poll(() =>
      trackedEvents.filter((name) => name === 'product_chosen_from_catalogue'),
    )
    .toEqual(['product_chosen_from_catalogue'])

  const toast = page.getByTestId('action-toast')
  await expect(toast).toContainText('Arlo 3-seat sofa is on the plan')
  // Only the message is spoken: the buttons are outside the live region.
  const message = toast.getByRole('status')
  await expect(message).toHaveText('Arlo 3-seat sofa is on the plan')
  await expect(message.getByRole('button')).toHaveCount(0)
  await toast.getByRole('button', { name: 'Undo' }).click()
  await expect(item.getByTestId('item-product-name')).toBeHidden()
  await expect(message).toBeEmpty()
})

/** Teo comes in grey (the row's product) and in blue, a smaller variant. */
async function answerTeo(page: Page) {
  const grey = { ...CARDS[1], variantCount: 2 }
  const blue = {
    ...card('teo-blue', 'Teo 3-seat sofa, blue', [1900, 850, 860]),
    variantCount: 2,
  }
  const variants = [
    { ...grey, colour: 'šedá' },
    { ...blue, colour: 'modrá' },
  ]
  return answerProducts(page, {
    teo: { product: productDetail(grey, 'šedá'), variants },
    'teo-blue': { product: productDetail(blue, 'modrá'), variants },
  })
}

test('a row opens the product view; only "Choose" chooses, and takes the variant shown', async ({
  page,
}) => {
  await signIn(page)
  await answerCatalogue(page)
  await answerTeo(page)
  const item = await sofaInRoom(page)
  await item.getByRole('button', { name: 'Find in catalogue' }).click()

  const finder = finderOf(page)
  const ghost = page.getByTestId('catalogue-ghost')
  const teo = finder
    .getByTestId('catalogue-row')
    .filter({ hasText: 'Teo 3-seat sofa' })
  const heading = finder.getByRole('heading', {
    name: 'Teo 3-seat sofa',
    exact: true,
  })

  // Enter on a row opens its details: a stray Enter chooses nothing.
  await teo.focus()
  await page.keyboard.press('Enter')
  await expect(heading).toBeFocused()
  await expect(item.getByTestId('item-product-name')).toBeHidden()
  await expect(
    finder.getByRole('button', { name: 'Photo 2 of 3' }),
  ).toBeVisible()
  await expect(finder.getByText('Solid frame, removable covers.')).toBeVisible()
  await expect(ghost).toHaveText('205 × 88 cm')

  // Escape closes the view, not the panel; the focus is back on the row.
  await page.keyboard.press('Escape')
  await expect(heading).toBeHidden()
  await expect(finder).toBeVisible()
  await expect(teo).toBeFocused()

  // A click opens it too; "Back to the list" closes it the same way.
  await teo.getByText('Teo 3-seat sofa').click()
  await expect(heading).toBeFocused()
  await finder.getByRole('button', { name: 'Back to the list' }).click()
  await expect(heading).toBeHidden()
  await expect(teo).toBeFocused()

  // The blue variant: its own size on the plan, and "Choose" puts it there (Review Focus 3).
  await teo.press('Enter')
  await finder.getByRole('button', { name: /modrá/ }).click()
  await expect(
    finder.getByRole('heading', { name: 'Teo 3-seat sofa, blue' }),
  ).toBeVisible()
  await expect(ghost).toHaveText('190 × 85 cm')
  await finder
    .getByTestId('finder-product-step')
    .getByRole('button', { name: 'Choose', exact: true })
    .click()
  await expect(finder).toBeHidden()
  await expect(item.getByTestId('item-product-name')).toHaveText(
    'Teo 3-seat sofa, blue',
  )
})

test("a product view that fails takes the row's ghost off the plan", async ({
  page,
}) => {
  await signIn(page)
  await answerCatalogue(page)
  // Only Teo has a detail: Arlo is gone from the catalogue (404).
  await answerTeo(page)
  const item = await sofaInRoom(page)
  await item.getByRole('button', { name: 'Find in catalogue' }).click()

  const finder = finderOf(page)
  const ghost = page.getByTestId('catalogue-ghost')
  const arlo = finder
    .getByTestId('catalogue-row')
    .filter({ hasText: 'Arlo 3-seat sofa' })
  await arlo.focus()
  await expect(ghost).toHaveText('218 × 92 cm')

  await page.keyboard.press('Enter')
  await expect(
    finder.getByText('This product is no longer in the catalogue.'),
  ).toBeVisible()
  await expect(ghost).toBeHidden()
})

test("the kind's own filter: seats for a dining table", async ({ page }) => {
  await signIn(page)
  const bodies: { minSeats?: number }[] = []
  await page.route('**/api/catalogue/market', (route) =>
    route.fulfill({ json: { status: 'ok', market: null } }),
  )
  await page.route('**/api/catalogue', (route) => {
    bodies.push(route.request().postDataJSON() as { minSeats?: number })
    return route.fulfill({
      json: { status: 'ok', market: 'cz', results: [], nextCursor: null },
    })
  })
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await openFurnitureRoom(page, 'Dining')
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Dining table', exact: true })
    .focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('k')

  const finder = finderOf(page)
  await expect(finder).toBeVisible()
  await expect.poll(() => bodies.length).toBeGreaterThan(0)
  expect(bodies.at(-1)).not.toHaveProperty('minSeats')
  await finder.getByRole('button', { name: /^Filters/ }).click()
  await finder
    .getByRole('group', { name: 'Seats' })
    .getByRole('button', { name: '6+' })
    .click()
  await expect.poll(() => bodies.at(-1)?.minSeats).toBe(6)

  const chip = finder.getByRole('button', {
    name: 'Remove the filter: 6+ seats',
  })
  await expect(chip).toBeVisible()
  await chip.click()
  await expect(chip).toBeHidden()
  // The search without it is the first one, still at hand: nothing is asked again.
  await expect(
    finder
      .getByRole('group', { name: 'Seats' })
      .getByRole('button', { name: '6+' }),
  ).toHaveAttribute('aria-pressed', 'false')
})

test.describe('on a tablet', () => {
  test.use({ hasTouch: true, viewport: { width: 1024, height: 768 } })

  test('a tap opens the product view and shows the ghost; "Choose" inside chooses', async ({
    page,
  }) => {
    await signIn(page)
    await answerCatalogue(page)
    await answerTeo(page)
    const item = await sofaInRoom(page)
    await item.getByRole('button', { name: 'Find in catalogue' }).tap()

    const finder = finderOf(page)
    const ghost = page.getByTestId('catalogue-ghost')
    await finder.getByText('Teo 3-seat sofa').tap()
    await expect(
      finder.getByRole('heading', { name: 'Teo 3-seat sofa', exact: true }),
    ).toBeVisible()
    await expect(ghost).toHaveText('205 × 88 cm')
    await expect(item.getByTestId('item-product-name')).toBeHidden()

    await finder
      .getByTestId('finder-product-step')
      .getByRole('button', { name: 'Choose', exact: true })
      .tap()
    await expect(finder).toBeHidden()
    await expect(item.getByTestId('item-product-name')).toHaveText(
      'Teo 3-seat sofa',
    )
  })
})
