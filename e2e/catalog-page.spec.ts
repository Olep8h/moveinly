import { expect, test } from './fixtures'
import {
  IMAGE_HOST,
  answerProducts,
  productDetail,
} from './support/catalogueProduct'
import type { Locator, Page } from '@playwright/test'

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
    id: `bonami-cz:${id}`,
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
const TABLES = [card('jurien', 'Jurien table', 'table', [1600, 900, 750])]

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
  minSeats?: number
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
        results: body.kinds.includes('bed')
          ? BEDS
          : body.kinds.includes('table')
            ? TABLES
            : SOFAS,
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

const cards = (page: Page) => page.getByTestId('catalog-row')

for (const [height, rows] of [
  [800, 8],
  [1400, 11],
] as const) {
  test(`while the first page loads, skeleton rows fill the window (${height} px: ${rows})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height })
    await signIn(page)
    await page.route('**/api/catalogue/market', (route) =>
      route.fulfill({ json: { status: 'ok', market: null } }),
    )
    // The search never answers in this test: the list stays loading.
    await page.route('**/api/catalogue', () => undefined)
    await page.goto('/catalog')
    await expect(page.getByTestId('skeleton-row')).toHaveCount(rows)
    // The height of a real row with a one-line name, so the list does not jump when it comes.
    const box = await page.getByTestId('skeleton-row').first().boundingBox()
    expect(box?.height).toBe(138)
  })
}

test('the kind list switches the list; sort and filters live in the address', async ({
  page,
}) => {
  await signIn(page)
  const bodies = await answerCatalogue(page)
  await page.goto('/catalog')

  await expect(
    page.getByRole('heading', { name: 'Sofa', level: 1 }),
  ).toBeVisible()
  await expect(cards(page)).toHaveCount(2)
  const arlo = cards(page).filter({ hasText: 'Arlo 3-seat sofa' })
  await expect(arlo.getByText('218 × 92 × 84 cm')).toBeVisible()
  await expect(arlo.getByText("the shop's price before the sale")).toBeVisible()
  await expect(
    arlo.getByRole('link', { name: 'Open in the shop, partner link' }),
  ).toHaveAttribute('rel', 'sponsored noopener noreferrer')
  await expect(arlo).toHaveAccessibleDescription('Enter: details')
  await expect(
    page.getByText('Delivery only to Czechia and Slovakia'),
  ).toBeVisible()
  expect(bodies[0]).toMatchObject({
    kinds: ['sofa', 'sofa_bed'],
    sort: 'price-asc',
  })
  expect(bodies[0].place).toBeUndefined()

  // The kinds by room, a link each; the filters are open without a button.
  const kinds = page.getByRole('navigation', { name: 'Kind' })
  await expect(
    kinds.getByRole('heading', { name: 'Living room' }),
  ).toBeVisible()
  await expect(kinds.getByRole('heading', { name: 'Bedroom' })).toBeVisible()
  await expect(
    kinds.getByRole('link', { name: 'Sofa', exact: true }),
  ).toHaveAttribute('aria-current', 'page')
  await expect(
    page.getByRole('button', { name: 'Light', exact: true }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Price ↓' }).click()
  await expect(page).toHaveURL(/sort=price-desc/)
  await kinds.getByRole('button', { name: 'Bedroom' }).click()
  await kinds.getByRole('link', { name: 'Double bed' }).click()
  await expect(page).toHaveURL(/kind=bed/)
  await expect(page).toHaveURL(/sort=price-desc/)
  await expect(
    page.getByRole('heading', { name: 'Double bed', level: 1 }),
  ).toBeVisible()
  await expect(cards(page)).toHaveCount(1)
  await expect(cards(page).first()).toContainText('Nora bed')

  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await expect(page).toHaveURL(/palette=/)

  await page.reload()
  await expect(kinds.getByRole('link', { name: 'Double bed' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.getByRole('button', { name: 'Price ↓' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(
    page.getByRole('button', { name: 'Light', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(cards(page)).toHaveCount(1)
  expect(bodies.at(-1)).toMatchObject({
    kinds: ['bed'],
    sort: 'price-desc',
    palettes: ['light'],
  })
})

/** The rooms of the kinds list, by name. */
const room = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Kind' })
    .getByRole('button', { name, exact: true })

test("the kinds by room: only the current kind's room is open, and opened rooms stay open for the visit", async ({
  page,
  browserName,
}) => {
  await signIn(page)
  await answerCatalogue(page)
  await page.goto('/catalog?kind=bed')
  const kinds = page.getByRole('navigation', { name: 'Kind' })
  await expect(kinds.getByRole('link', { name: 'Double bed' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  // Only one current kind (the default kind's link, Sofa, is not current here).
  await expect(kinds.locator('[aria-current="page"]')).toHaveCount(1)
  await expect(room(page, 'Bedroom')).toHaveAttribute('aria-expanded', 'true')
  await expect(room(page, 'Bedroom')).toHaveAccessibleDescription('Kinds: 5')
  for (const name of ['Living room', 'Kitchen', 'Dining', 'Work', 'Lighting'])
    await expect(room(page, name)).toHaveAttribute('aria-expanded', 'false')
  // A line between rooms, none above the first.
  const divider = (name: string) =>
    room(page, name)
      .locator('xpath=../..')
      .evaluate((group) => getComputedStyle(group).borderTopWidth)
  expect(await divider('Living room')).toBe('0px')
  expect(await divider('Bedroom')).toBe('1px')
  await expect(
    kinds.getByRole('link', { name: 'Sofa', exact: true }),
  ).toBeHidden()

  await room(page, 'Lighting').click()
  await expect(room(page, 'Lighting')).toHaveAttribute('aria-expanded', 'true')
  await expect(kinds.getByRole('link', { name: 'Floor lamp' })).toBeVisible()

  // Remembered in this tab: a reload keeps the rooms as they were.
  await page.reload()
  await expect(room(page, 'Lighting')).toHaveAttribute('aria-expanded', 'true')
  await expect(room(page, 'Bedroom')).toHaveAttribute('aria-expanded', 'true')
  await expect(room(page, 'Living room')).toHaveAttribute(
    'aria-expanded',
    'false',
  )

  // The keyboard: Enter and Space open and close a room; Tab passes a closed room's links.
  await room(page, 'Living room').focus()
  await page.keyboard.press('Enter')
  await expect(room(page, 'Living room')).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await expect(
    kinds.getByRole('link', { name: 'Sofa', exact: true }),
  ).toBeVisible()
  await page.keyboard.press('Space')
  await expect(room(page, 'Living room')).toHaveAttribute(
    'aria-expanded',
    'false',
  )
  // WebKit reaches buttons with Tab only with Alt held (the macOS default it copies).
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  await page.keyboard.press(tab)
  await expect(room(page, 'Bedroom')).toBeFocused()
  await room(page, 'Work').focus()
  await page.keyboard.press(tab)
  await expect(room(page, 'Hallway')).toBeFocused()
})

/** Every room of the kinds list was opened earlier in the visit (so the list is long). */
const rememberRoomsOpen = (page: Page) =>
  page.addInitScript(() =>
    sessionStorage.setItem(
      'moveinly:catalog-open-groups',
      JSON.stringify([
        'living',
        'bedroom',
        'kitchen',
        'dining',
        'work',
        'hall',
        'bathroom',
      ]),
    ),
  )

test('the current kind is in view in the sidebar, without moving the page', async ({
  page,
}) => {
  await signIn(page)
  await answerCatalogue(page)
  await rememberRoomsOpen(page)
  await page.goto('/catalog?kind=table_lamp')
  const current = page
    .getByRole('navigation', { name: 'Kind' })
    .getByRole('link', { name: 'Table lamp' })
  await expect(current).toHaveAttribute('aria-current', 'page')
  await expect(room(page, 'Living room')).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await expect(current).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

/** The sidebar's scrolling box (wide screens). */
const sidebarBox = (page: Page) =>
  page
    .getByRole('complementary', { name: 'Kinds and filters' })
    .locator('> div')

/** Two frames: the effects of the last render have run. */
const twoFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  )

test('a room closed by the person is not scrolled to when the filters arrive', async ({
  page,
}) => {
  // The session is answered only when the test says so: the filters come in later.
  let answerSession = () => {}
  const sessionAnswered = new Promise<void>((resolve) => {
    answerSession = resolve
  })
  await page.route('**/api/auth/**', async (route) => {
    if (!route.request().url().endsWith('/get-session'))
      return route.fulfill({ status: 404, json: {} })
    await sessionAnswered
    return route.fulfill({ json: { user: USER, session: {} } })
  })
  await page.route('**/api/taste', (route) =>
    route.fulfill({ json: { status: 'ok', taste: null } }),
  )
  await answerCatalogue(page)
  await rememberRoomsOpen(page)
  await page.goto('/catalog?kind=table_lamp')
  const current = page
    .getByRole('navigation', { name: 'Kind' })
    .getByRole('link', { name: 'Table lamp' })
  // Without the filters the list is too short to show the link, but it is scrolled to its end.
  const scrollTop = () => sidebarBox(page).evaluate((box) => box.scrollTop)
  await expect.poll(scrollTop).toBeGreaterThan(0)

  // Chromium's scroll anchoring may move the list back when the filters come in: off, so only
  // the page's own scrolling counts.
  await sidebarBox(page).evaluate((box) => {
    box.style.overflowAnchor = 'none'
  })
  await room(page, 'Lighting').click()
  await expect(current).toBeHidden()
  await twoFrames(page)
  const scrolled = await scrollTop()
  expect(scrolled).toBeGreaterThan(0)

  answerSession()
  await expect(
    page.getByRole('heading', { name: 'Filters', exact: true }),
  ).toBeVisible()
  await twoFrames(page)
  expect(await scrollTop()).toBe(scrolled)
})

test('a window widened past 1024 px shows the current kind in the sidebar', async ({
  page,
}) => {
  // A tablet turned from portrait to landscape: the sidebar was there, but not shown.
  await page.setViewportSize({ width: 900, height: 720 })
  await signIn(page)
  await answerCatalogue(page)
  await rememberRoomsOpen(page)
  await page.goto('/catalog?kind=table_lamp')
  await expect(cards(page)).toHaveCount(2)
  await expect(page.getByRole('navigation', { name: 'Kind' })).toBeHidden()

  await page.setViewportSize({ width: 1280, height: 720 })
  const current = page
    .getByRole('navigation', { name: 'Kind' })
    .getByRole('link', { name: 'Table lamp' })
  await expect(current).toBeInViewport({ ratio: 1 })
})

test("the kind's own filter: seats at a table, dropped for another kind", async ({
  page,
}) => {
  await signIn(page)
  const bodies = await answerCatalogue(page)
  await page.goto('/catalog?kind=table')
  await expect(cards(page)).toHaveCount(1)

  const seats = page.getByRole('group', { name: 'Seats' })
  await seats.getByRole('button', { name: '6+' }).click()
  await expect(page).toHaveURL(/seats=6/)
  await expect.poll(() => bodies.at(-1)?.minSeats).toBe(6)
  await expect(seats.getByRole('button', { name: '6+' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  // A sofa has its own seats (2+, 3+, 4+): a table's 6+ is not carried over.
  const kinds = page.getByRole('navigation', { name: 'Kind' })
  await kinds.getByRole('button', { name: 'Living room' }).click()
  await kinds.getByRole('link', { name: 'Sofa', exact: true }).click()
  await expect(cards(page)).toHaveCount(2)
  await expect(page).not.toHaveURL(/seats=/)
  expect(bodies.at(-1)).not.toHaveProperty('minSeats')

  // Typed into the address for a kind without seats: dropped, never filtering silently.
  await page.goto('/catalog?kind=bed&seats=6')
  await expect(cards(page)).toHaveCount(1)
  expect(bodies.at(-1)).toMatchObject({ kinds: ['bed'] })
  expect(bodies.at(-1)).not.toHaveProperty('minSeats')
  await expect(page.getByRole('group', { name: 'Seats' })).toBeHidden()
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

test('the country of the prices is changed on the account page, and the catalogue comes back in it', async ({
  page,
}) => {
  await signIn(page)
  // The account's choice, as the server keeps it; the search answers in its market.
  const account: { market: 'cz' | 'sk' | null } = { market: null }
  await page.route('**/api/catalogue/market', (route) => {
    const request = route.request()
    expect(request.headers()['x-owner-id']).toBe(USER.id)
    if (request.method() === 'PUT')
      account.market = (
        request.postDataJSON() as { market: 'cz' | 'sk' }
      ).market
    return route.fulfill({
      json: { status: 'ok', market: account.market, visitorMarket: 'cz' },
    })
  })
  await page.route('**/api/catalogue', (route) => {
    const market = account.market ?? 'cz'
    const results = SOFAS.map((sofa) =>
      market === 'sk'
        ? {
            ...sofa,
            id: sofa.id.replace('-cz', '-sk'),
            currency: 'EUR',
            price: 79900,
            oldPrice: null,
          }
        : sofa,
    )
    return route.fulfill({
      json: { status: 'ok', market, results, nextCursor: null },
    })
  })
  await page.goto('/catalog')
  await expect(cards(page)).toHaveCount(2)

  // No switch any more: one line, and the way to the account page and back.
  await expect(page.getByRole('group', { name: 'Country' })).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'sk', exact: true }),
  ).toHaveCount(0)
  await expect(page.getByText('Prices for Czechia')).toBeVisible()
  const change = page.getByRole('link', {
    name: 'Change the country for prices',
  })
  await expect(change).toHaveAttribute(
    'href',
    '/account?next=%2Fcatalog&focus=country',
  )
  await change.click()

  // The setting takes the focus; the page does not go back by itself.
  await expect(page).toHaveURL(/\/account\?/)
  const setting = page.getByRole('group', { name: 'Country for prices' })
  await expect(setting).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Country for prices' }),
  ).toBeFocused()
  // Nothing chosen: no country is checked, the line says which one the catalogue goes by, and
  // choosing that very country stores it.
  await expect(setting).toContainText('By your location: Czechia')
  await expect(setting.getByRole('radio', { checked: true })).toHaveCount(0)
  await setting.getByRole('radio', { name: /Czechia/ }).check()
  await expect(
    page.getByRole('status').filter({ hasText: 'Saved' }),
  ).toHaveText('Saved: prices for Czechia.')
  expect(account.market).toBe('cz')
  await expect(setting).not.toContainText('By your location')

  await setting.getByRole('radio', { name: /Slovakia/ }).check()
  await expect(
    page.getByRole('status').filter({ hasText: 'Saved' }),
  ).toHaveText('Saved: prices for Slovakia.')
  expect(account.market).toBe('sk')
  await expect(page).toHaveURL(/\/account\?/)

  await page.getByRole('link', { name: 'Back to where you were' }).click()
  await expect(page).toHaveURL(/\/catalog$/)
  await expect(page.getByText('Prices for Slovakia')).toBeVisible()
  await expect(cards(page).first()).toContainText('€')
  await expect(cards(page).first()).not.toContainText('CZK')
})

test('a country that could not be saved is said, and the choice goes back', async ({
  page,
}) => {
  await signIn(page)
  await page.route('**/api/catalogue/market', (route) =>
    route.request().method() === 'PUT'
      ? route.fulfill({ status: 503, json: { status: 'unavailable' } })
      : route.fulfill({
          json: { status: 'ok', market: 'cz', visitorMarket: 'sk' },
        }),
  )
  await page.goto('/account')
  const setting = page.getByRole('group', { name: 'Country for prices' })
  await expect(setting.getByRole('radio', { name: /Czechia/ })).toBeChecked()
  await expect(setting).not.toContainText('By your location')
  // A click, not `check`: the refusal may put the choice back before the check looks.
  await setting.getByRole('radio', { name: /Slovakia/ }).click()
  await expect(page.getByRole('alert')).toHaveText(
    'The country could not be saved. Check the connection and try again.',
  )
  await expect(setting.getByRole('radio', { name: /Czechia/ })).toBeChecked()

  // A second failure is said again: the alert is a new one, not the old one left in place.
  await page
    .getByRole('alert')
    .evaluate((alert) => alert.setAttribute('data-seen', ''))
  await setting.getByRole('radio', { name: /Slovakia/ }).click()
  await expect(page.getByRole('alert')).toHaveText(
    'The country could not be saved. Check the connection and try again.',
  )
  await expect(page.getByRole('alert')).not.toHaveAttribute('data-seen')
  await expect(setting.getByRole('radio', { name: /Czechia/ })).toBeChecked()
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
  const message = page.getByText(
    'Too many searches in a minute. Try again in a moment.',
  )
  // The list grows as its rows are measured, so one wheel can stop short of the end: wheel
  // on until the end is reached, as a person would (a refused page must still be asked once).
  await scrollUntilVisible(page, message)
  // A while for a loop to show itself.
  await page.waitForTimeout(1000)
  expect(nextPageAsks).toBe(1)
  const asked = nextPageAsks

  refuse = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(message).toBeHidden()
  expect(nextPageAsks).toBe(asked + 1)
  await scrollUntilVisible(page, page.getByText('Last sofa'))
})

test('scrolls in one go ask for the next page once', async ({ page }) => {
  await signIn(page)
  await page.route('**/api/catalogue/market', (route) =>
    route.fulfill({ json: { status: 'ok', market: null } }),
  )
  const firstPage = Array.from({ length: 24 }, (_, at) =>
    card(`sofa-${at}`, `Sofa ${at}`, 'sofa', [2000, 900, 800]),
  )
  let nextPageAsks = 0
  await page.route('**/api/catalogue', (route) => {
    const body = route.request().postDataJSON() as { cursor?: string }
    if (body.cursor !== undefined) nextPageAsks += 1
    return route.fulfill({
      json: {
        status: 'ok',
        market: 'cz',
        results:
          body.cursor === undefined
            ? firstPage
            : [card('last', 'Last sofa', 'sofa', [2000, 900, 800])],
        nextCursor: body.cursor === undefined ? 'c2' : null,
      },
    })
  })
  await page.goto('/catalog')
  await expect(cards(page).first()).toBeVisible()
  // Both inside one task: the list draws twice before the first ask can be seen in its state,
  // as it does when a slow machine measures its rows while the page scrolls.
  await page.evaluate(() => {
    const end = document.documentElement.scrollHeight
    for (let y = 0; y <= end; y += 100) {
      window.scrollTo(0, y)
      window.dispatchEvent(new Event('scroll'))
    }
  })
  await scrollUntilVisible(page, page.getByText('Last sofa'))
  expect(nextPageAsks).toBe(1)
})

/** Wheels the window down until `target` is on screen (the virtual list measures rows as it goes). */
async function scrollUntilVisible(page: Page, target: Locator) {
  await expect(async () => {
    await page.mouse.wheel(0, 20_000)
    await expect(target).toBeVisible({ timeout: 300 })
  }).toPass()
}

/** Arlo has a detail; any other product is gone from the catalogue. */
async function answerArlo(page: Page) {
  const arlo = SOFAS[0]
  return answerProducts(page, {
    [arlo.id]: {
      product: productDetail(arlo),
      variants: [{ ...arlo, colour: null }],
    },
  })
}

test('a row opens the product sheet in the address; Back and Escape close it, back to the row', async ({
  page,
}) => {
  await signIn(page)
  await answerCatalogue(page)
  await answerArlo(page)
  await page.goto('/catalog')
  const arlo = cards(page).filter({ hasText: 'Arlo 3-seat sofa' })
  const sheet = page.getByRole('dialog', { name: 'Product' })
  const name = sheet.getByRole('heading', { name: 'Arlo 3-seat sofa' })

  await arlo.getByText('Arlo 3-seat sofa').click()
  await expect(page).toHaveURL(/product=bonami-cz/)
  await expect(name).toBeFocused()
  await expect(sheet.getByText('Solid frame, removable covers.')).toBeVisible()

  await page.goBack()
  await expect(sheet).toBeHidden()
  await expect(page).not.toHaveURL(/product=/)
  await expect(arlo).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(name).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(page).not.toHaveURL(/product=/)
  await expect(arlo).toBeFocused()
  await expect(page).toHaveURL(/\/catalog/)

  // "Put on a plan" in the sheet opens the project picker over it.
  await arlo.press('Enter')
  await sheet.getByRole('button', { name: 'Put on a plan' }).click()
  const picker = page.getByRole('dialog', { name: 'Put on a plan' })
  await expect(picker).toBeVisible()
  // The picker shows a few milliseconds before it is the top layer (Radix registers it in an
  // effect); until then Escape still closes the sheet. Once it is on top, the sheet under it
  // takes no pointer (and is hidden from the accessibility tree, hence `includeHidden`).
  await expect(
    page.getByRole('dialog', { name: 'Product', includeHidden: true }),
  ).toHaveCSS('pointer-events', 'none')
  await page.keyboard.press('Escape')
  await expect(picker).toBeHidden()
  await expect(sheet).toBeVisible()
})

test('product pictures come through our Worker; the browser never asks a shop', async ({
  page,
}) => {
  await signIn(page)
  await answerCatalogue(page)
  const picture = `${IMAGE_HOST}/arlo.jpg`
  await page.route('**/api/catalogue', (route) =>
    route.fulfill({
      json: {
        status: 'ok',
        market: 'cz',
        results: SOFAS.map((sofa, at) =>
          at === 0 ? { ...sofa, imageUrl: picture } : sofa,
        ),
        nextCursor: null,
      },
    }),
  )
  await answerArlo(page)
  const toShops: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).hostname.endsWith('bonami.cz'))
      toShops.push(request.url())
  })
  await page.goto('/catalog')

  const arlo = cards(page).filter({ hasText: 'Arlo 3-seat sofa' })
  const photo = arlo.locator('img')
  await expect(photo).toHaveAttribute(
    'src',
    `/api/product-image?u=${encodeURIComponent(picture)}`,
  )
  await expect
    .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0)

  // The product's gallery too.
  await arlo.getByText('Arlo 3-seat sofa').click()
  const sheet = page.getByRole('dialog', { name: 'Product' })
  const gallery = sheet.getByRole('group', { name: /Arlo 3-seat sofa/ })
  await expect(gallery.locator('img')).toHaveAttribute(
    'src',
    /^\/api\/product-image\?u=https%3A%2F%2F1\.bonami\.cz%2Fe2e%2F/,
  )
  await expect(sheet.locator('button img')).toHaveCount(3)
  expect(toShops).toEqual([])
})

// Kondela's Cloudflare refuses our Worker (2026-12-04), so its pictures come from its own site,
// with no page address sent along, as the privacy text says.
test('a Kondela picture comes from Kondela, with no referrer', async ({
  page,
}) => {
  await signIn(page)
  const picture = 'https://obrazky.kondela.sk/Files/e2e/arlo-2000px.png'
  await page.route('**/api/catalogue', (route) =>
    route.fulfill({
      json: {
        status: 'ok',
        market: 'cz',
        results: SOFAS.map((sofa, at) =>
          at === 0 ? { ...sofa, imageUrl: picture } : sofa,
        ),
        nextCursor: null,
      },
    }),
  )
  const referrers: (string | undefined)[] = []
  await page.route('https://obrazky.kondela.sk/**', async (route) => {
    referrers.push(route.request().headers()['referer'])
    await route.fulfill({
      contentType: 'image/png',
      body: Buffer.from(ONE_PIXEL_PNG, 'base64'),
    })
  })
  await page.goto('/catalog')

  const photo = cards(page)
    .filter({ hasText: 'Arlo 3-seat sofa' })
    .locator('img')
  await expect(photo).toHaveAttribute('src', picture)
  await expect(photo).toHaveAttribute('referrerpolicy', 'no-referrer')
  await expect
    .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0)
  expect(referrers.length).toBeGreaterThan(0)
  expect(referrers.every((referrer) => referrer === undefined)).toBe(true)
})

const ONE_PIXEL_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

/**
 * The window's scroll once it has stopped moving (ten frames in a row at one place). WebKit on
 * Linux animates a wheel scroll and `mouse.wheel` returns before it lands, so a value read at
 * once can still be on its way.
 */
function settledScroll(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let last = window.scrollY
        let still = 0
        const tick = () => {
          if (window.scrollY !== last) {
            last = window.scrollY
            still = 0
          } else if (++still >= 10) return resolve(last)
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
}

test('opening and closing a product keeps the list where it was scrolled', async ({
  page,
}) => {
  await signIn(page)
  await page.route('**/api/catalogue/market', (route) =>
    route.fulfill({ json: { status: 'ok', market: null } }),
  )
  const sofas = Array.from({ length: 36 }, (_, at) =>
    card(`sofa-${at}`, `Sofa ${at}`, 'sofa', [2000, 900, 800]),
  )
  await page.route('**/api/catalogue', (route) =>
    route.fulfill({
      json: { status: 'ok', market: 'cz', results: sofas, nextCursor: null },
    }),
  )
  const far = sofas[30]
  await answerProducts(page, {
    [far.id]: {
      product: productDetail(far),
      variants: [{ ...far, colour: null }],
    },
  })
  await page.goto('/catalog')
  await expect(cards(page).first()).toBeVisible()
  const row = cards(page).filter({ hasText: 'Sofa 30' })
  // The list is virtual: the row exists once the window is scrolled near it.
  await expect(async () => {
    await page.mouse.wheel(0, 400)
    await expect(row).toBeInViewport({ timeout: 200 })
  }).toPass()
  const scrolled = await settledScroll(page)
  expect(scrolled).toBeGreaterThan(500)

  await row.getByText('Sofa 30').click()
  const sheet = page.getByRole('dialog', { name: 'Product' })
  await expect(sheet.getByRole('heading', { name: 'Sofa 30' })).toBeFocused()
  await expect(page).toHaveURL(/product=bonami-cz/)
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled)

  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(page).not.toHaveURL(/product=/)
  await expect(row).toBeFocused()
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled)
})

test('a pasted link to a product no longer there: a quiet message, and closing stays in the app', async ({
  page,
}) => {
  await signIn(page)
  await answerCatalogue(page)
  const asked = await answerArlo(page)
  await page.goto('/catalog?product=bonami-cz:gone')
  const sheet = page.getByRole('dialog', { name: 'Product' })
  await expect(
    sheet.getByText('This product is no longer in the catalogue.'),
  ).toBeVisible()
  expect(asked).toContain('bonami-cz:gone')
  await expect(sheet.getByRole('button', { name: 'Try again' })).toBeHidden()

  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(page).toHaveURL(/\/catalog$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()

  // An id that is not a catalogue id never reaches the server.
  await page.goto('/catalog?product=%3Cscript%3E')
  await expect(cards(page)).toHaveCount(2)
  await expect(sheet).toBeHidden()
  expect(asked).not.toContain('<script>')
})

test.describe('on a narrow screen', () => {
  test.use({ viewport: { width: 900, height: 800 } })

  test('"Kinds and filters" opens the sidebar as a sheet', async ({ page }) => {
    await signIn(page)
    await answerCatalogue(page)
    await page.goto('/catalog')
    await expect(cards(page)).toHaveCount(2)
    await expect(page.getByRole('navigation', { name: 'Kind' })).toBeHidden()

    const button = page.getByRole('button', { name: 'Kinds and filters' })
    await button.click()
    const sheet = page.getByRole('dialog', { name: 'Kinds and filters' })
    await expect(sheet.getByRole('navigation', { name: 'Kind' })).toBeVisible()
    await expect(
      sheet.getByRole('button', { name: 'Light', exact: true }),
    ).toBeVisible()
    await expect(sheet.getByText('Prices for Czechia')).toBeVisible()
    await expect(
      sheet.getByRole('link', { name: 'Change the country for prices' }),
    ).toHaveAttribute('href', /^\/account\?next=%2Fcatalog.*&focus=country$/)
    // The rooms fold there too: only the current kind's is open.
    await expect(room(page, 'Living room')).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    await expect(room(page, 'Bedroom')).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    await room(page, 'Bedroom').click()
    await expect(sheet.getByRole('link', { name: 'Double bed' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(button).toBeFocused()
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 400, height: 800 } })

  test("the sheet shows the current kind's link without scrolling", async ({
    page,
  }) => {
    await signIn(page)
    await answerCatalogue(page)
    await rememberRoomsOpen(page)
    await page.goto('/catalog?kind=table_lamp')
    await expect(cards(page)).toHaveCount(2)
    await page.getByRole('button', { name: 'Kinds and filters' }).click()
    const current = page
      .getByRole('dialog', { name: 'Kinds and filters' })
      .getByRole('navigation', { name: 'Kind' })
      .getByRole('link', { name: 'Table lamp' })
    await expect(current).toHaveAttribute('aria-current', 'page')
    await expect(current).toBeInViewport({ ratio: 1 })
  })
})
