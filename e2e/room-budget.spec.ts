import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import { leavePage } from './support/visit'
import type { Locator, Page } from '@playwright/test'

test.use({ account: 'signed-in' })

const KC = 100

/** A catalogue card as `/api/catalogue` sends it, with the taste number of the room budget. */
function card(
  id: string,
  name: string,
  kind: string,
  koruny: number,
  score: number,
  [width, depth, height]: [number, number, number],
) {
  const url = `https://www.bonami.cz/p/${id}`
  return {
    id,
    name,
    shop: 'bonami-cz',
    url,
    imageUrl: null,
    price: koruny * KC,
    oldPrice: null,
    currency: 'CZK',
    available: true,
    kind,
    width,
    depth,
    height,
    unknownSides: [],
    tier: 1,
    variantCount: 1,
    matchesStyle: false,
    score,
    affiliateUrl: `https://partner.example/?url=${encodeURIComponent(url)}`,
  }
}

// With 30 000 Kč the best set is Arlo, Oak and Arc (25 000 Kč); Nora instead of Arlo takes it
// over by 1 000 Kč, and rebalancing then takes the Mini lamp (29 700 Kč).
const CARDS: Record<string, ReturnType<typeof card>[]> = {
  sofa: [
    card('arlo', 'Arlo sofa', 'sofa', 18_000, 0.9, [2100, 900, 800]),
    card('teo', 'Teo sofa', 'sofa', 14_000, 0.6, [2100, 900, 800]),
    card('nora', 'Nora sofa', 'sofa', 24_000, 0.95, [2100, 900, 800]),
  ],
  coffee_table: [
    card(
      'oak',
      'Oak coffee table',
      'coffee_table',
      4_500,
      0.9,
      [900, 550, 450],
    ),
    card(
      'pine',
      'Pine coffee table',
      'coffee_table',
      3_000,
      0.5,
      [900, 550, 450],
    ),
  ],
  floor_lamp: [
    card('arc', 'Arc floor lamp', 'floor_lamp', 2_500, 0.9, [350, 350, 1600]),
    card('mini', 'Mini floor lamp', 'floor_lamp', 1_200, 0.4, [350, 350, 1500]),
  ],
}

/** The catalogue answers each place by its kind. */
async function answerCatalogue(page: Page) {
  await page.route('**/api/catalogue', (route) => {
    const body = route.request().postDataJSON() as { kinds?: string[] }
    const results = (body.kinds ?? []).flatMap((kind) => CARDS[kind] ?? [])
    return route.fulfill({
      json: { status: 'ok', market: 'cz', results, nextCursor: null },
    })
  })
}

const point = (id: string, x: number, y: number) => ({ id, x, y })
const item = (
  id: string,
  kind: string,
  name: string,
  [x, y, width, depth, height]: number[],
  extra: Record<string, unknown> = {},
) => ({
  id,
  name,
  kind,
  x,
  y,
  rotation: 0,
  width,
  depth,
  height,
  elevation: 0,
  color: '#fbc1b8',
  shape: { kind: 'rect' },
  ...extra,
})

interface RoomOptions {
  /** The stored budget's currency (CZK by default). */
  currency?: 'CZK' | 'EUR'
  /** Only the bought TV stand: no place to furnish. */
  onlyChosen?: boolean
}

/** A living room 5 x 4 m with an empty sofa, coffee table and floor lamp, and a bought TV stand. */
function livingRoom(budget?: number, options: RoomOptions = {}) {
  const places = [
    item('sofa', 'sofa', 'Sofa', [2500, 500, 2200, 950, 800]),
    item('table', 'coffee_table', 'Coffee table', [2500, 1800, 1000, 600, 450]),
    item('lamp', 'floor_lamp', 'Floor lamp', [300, 300, 400, 400, 1600]),
  ]
  return {
    schemaVersion: 8,
    units: 'mm',
    ceilingHeight: 2600,
    wallThickness: 150,
    rooms: [
      {
        id: 'living',
        name: 'Living room',
        kind: 'room',
        points: [
          point('a', 0, 0),
          point('b', 5000, 0),
          point('c', 5000, 4000),
          point('d', 0, 4000),
        ],
        ...(budget === undefined
          ? {}
          : {
              budget: {
                amount: budget * KC,
                currency: options.currency ?? 'CZK',
              },
            }),
      },
    ],
    walls: [],
    structures: [],
    openings: [],
    items: [
      ...(options.onlyChosen === true ? [] : places),
      item('tv', 'tv_stand', 'TV stand', [2500, 3700, 1600, 400, 500], {
        productId: 'p-tv',
      }),
    ],
    products: [
      {
        id: 'p-tv',
        name: 'Oak TV stand',
        price: 6_490 * KC,
        currency: 'CZK',
        bought: true,
      },
    ],
  }
}

/** Opens the living room as a project and selects the room. */
async function openLivingRoom(
  page: Page,
  budget?: number,
  options: RoomOptions = {},
) {
  await answerCatalogue(page)
  await page.goto('/projects')
  await page.getByTestId('project-file-input').setInputFiles({
    name: 'living.moveinly.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        format: 'moveinly-project',
        formatVersion: 1,
        name: 'Living',
        plan: livingRoom(budget, options),
      }),
    ),
  })
  await expect(page.locator('canvas').first()).toBeVisible()
  await (
    await showLeftTab(page, 'Project')
  )
    .getByRole('region', { name: 'Rooms' })
    .getByRole('button', { name: /^Living room/ })
    .click()
}

const panelOf = (page: Page) =>
  page.getByRole('dialog', { name: 'Furnish within a budget' })
const rowOf = (page: Page, place: string) =>
  panelOf(page).getByTestId('room-budget-row').filter({ hasText: place })

test('a room without a budget offers "Set a budget", which opens the panel at the field', async ({
  page,
}) => {
  await openLivingRoom(page)
  const roomCard = page.getByRole('region', { name: 'Room' })
  await expect(roomCard.getByTestId('room-budget-set')).toBeVisible()
  await expect(roomCard.getByTestId('room-budget')).toHaveCount(0)
  await roomCard.getByRole('button', { name: 'Set a budget' }).click()
  const amount = panelOf(page).getByRole('textbox', { name: 'Budget in CZK' })
  await expect(amount).toBeFocused()
  await amount.fill('30 000')
  await amount.press('Enter')
  await expect(panelOf(page).getByRole('meter')).toHaveAttribute(
    'aria-valuetext',
    /^CZK\s25,000 of CZK\s30,000$/,
  )
  // The budget is in the plan: the card shows it, and it survives a reload.
  await expect(roomCard.getByTestId('room-budget')).toContainText(
    /Budget CZK\s30,000/,
  )
  await page.reload()
  await (
    await showLeftTab(page, 'Project')
  )
    .getByRole('region', { name: 'Rooms' })
    .getByRole('button', { name: /^Living room/ })
    .click()
  await expect(
    page.getByRole('region', { name: 'Room' }).getByTestId('room-budget'),
  ).toContainText(/Budget CZK\s30,000/)
})

test('a budget being typed is proposed for after a pause, with no "Nothing…" meanwhile, and written once', async ({
  page,
}) => {
  await openLivingRoom(page)
  const roomCard = page.getByRole('region', { name: 'Room' })
  await roomCard.getByRole('button', { name: 'Set a budget' }).click()
  const amount = panelOf(page).getByRole('textbox', { name: 'Budget in CZK' })
  await expect(amount).toBeFocused()
  await amount.pressSequentially('30000', { delay: 60 })
  // While it is typed and worked out, the places are loading, never "nothing within the budget".
  await expect(
    panelOf(page).getByText('Nothing for this place within the budget'),
  ).toHaveCount(0)
  // After the pause the proposal comes, with the focus still in the field.
  await expect(panelOf(page).getByRole('meter')).toHaveAttribute(
    'aria-valuetext',
    /^CZK\s25,000 of CZK\s30,000$/,
  )
  await expect(amount).toBeFocused()
  // Nothing is written to the room until the field is left or Enter is pressed.
  await expect(roomCard.getByTestId('room-budget')).toHaveCount(0)
  await amount.press('Enter')
  await expect(roomCard.getByTestId('room-budget')).toContainText(
    /Budget CZK\s30,000/,
  )
})

test('proposes a product for every place within the budget, and applies them as one step', async ({
  page,
  trackedEvents,
}) => {
  await openLivingRoom(page, 30_000)
  const roomCard = page.getByRole('region', { name: 'Room' })
  await expect(roomCard.getByTestId('room-budget')).toContainText(
    'Chosen CZK 6,490 · bought CZK 6,490 · to buy CZK 0',
  )
  await page.keyboard.press('k')
  const panel = panelOf(page)
  await expect(panel.getByTestId('room-budget-row')).toHaveCount(3)
  await expect(rowOf(page, 'Sofa')).toContainText('Arlo sofa')
  await expect(rowOf(page, 'Coffee table')).toContainText('Oak coffee table')
  await expect(rowOf(page, 'Floor lamp')).toContainText('Arc floor lamp')
  await expect(panel.getByTestId('room-budget-fixed')).toContainText(
    'Oak TV stand',
  )
  await expect(panel.getByTestId('room-budget-fixed')).toContainText('Bought')
  await panel.getByRole('button', { name: 'Apply all (3)' }).click()

  await expect(panel).toHaveCount(0)
  await expect(page.getByText('Products added to Living room: 3')).toBeVisible()
  // The funnel's steps: the set applied, its products chosen from the catalogue, each once.
  await leavePage(page)
  await expect
    .poll(() =>
      trackedEvents.filter(
        (name) =>
          name === 'budget_applied' || name === 'product_chosen_from_catalogue',
      ),
    )
    .toEqual(['budget_applied', 'product_chosen_from_catalogue'])
  await page.getByRole('button', { name: 'Shopping list' }).click()
  const list = page.getByRole('dialog', { name: 'Shopping list' })
  for (const name of ['Arlo sofa', 'Oak coffee table', 'Arc floor lamp'])
    await expect(list.getByText(name)).toBeVisible()
  await list.press('Escape')

  // The message's Undo takes back the whole set in one step.
  await page
    .getByTestId('action-toast')
    .getByRole('button', { name: 'Undo' })
    .click()
  await page.getByRole('button', { name: 'Shopping list' }).click()
  for (const name of ['Arlo sofa', 'Oak coffee table', 'Arc floor lamp'])
    await expect(list.getByText(name)).toHaveCount(0)
})

test('a swap pins its product and changes nothing else; over the budget, "Rebalance the rest" settles it', async ({
  page,
}) => {
  await openLivingRoom(page, 30_000)
  await page.keyboard.press('k')
  const panel = panelOf(page)
  await rowOf(page, 'Sofa').getByRole('button', { name: 'Swap Sofa' }).click()
  await panel
    .getByRole('group', { name: 'Alternatives for Sofa' })
    .getByRole('button', { name: /^Use Nora sofa/ })
    .click()
  await expect(rowOf(page, 'Sofa')).toContainText('Nora sofa')
  await expect(rowOf(page, 'Sofa')).toContainText('Your pick')
  await expect(
    rowOf(page, 'Sofa').getByRole('button', { name: 'Let us choose for Sofa' }),
  ).toBeVisible()
  await expect(rowOf(page, 'Floor lamp')).toContainText('Arc floor lamp')
  await expect(panel.getByRole('status')).toContainText(
    'Your pick takes the set over the budget by CZK 1,000',
  )
  const apply = panel.getByRole('button', { name: /^Apply all/ })
  await expect(apply).toBeDisabled()

  await panel.getByRole('button', { name: 'Rebalance the rest' }).click()
  await expect(rowOf(page, 'Sofa')).toContainText('Nora sofa')
  await expect(rowOf(page, 'Floor lamp')).toContainText('Mini floor lamp')
  await expect(apply).toBeEnabled()
})

test('a budget too small says the cheapest set, and raising to it makes a set', async ({
  page,
}) => {
  await openLivingRoom(page, 5_000)
  await page.keyboard.press('k')
  const panel = panelOf(page)
  await expect(panel.getByRole('status')).toContainText(
    'The budget is too small for this room',
  )
  await panel.getByRole('button', { name: 'Raise to CZK 18,200' }).click()
  await expect(rowOf(page, 'Sofa')).toContainText('Teo sofa')
  await expect(
    panel.getByRole('button', { name: 'Apply all (3)' }),
  ).toBeEnabled()
})

test('works with the keyboard alone, and Escape closes the alternatives, then the panel', async ({
  page,
  browserName,
}) => {
  // WebKit on macOS reaches buttons with Alt+Tab only.
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  /** Tabs (back with `shift`) until the target has the focus, at most 12 times. */
  const tabTo = async (target: Locator, shift = false) => {
    for (let step = 0; step < 12; step++) {
      if (
        await target.evaluate((element) => element === document.activeElement)
      )
        return
      await page.keyboard.press(shift ? `Shift+${tab}` : tab)
    }
    await expect(target).toBeFocused()
  }
  await openLivingRoom(page, 30_000)
  const furnish = page
    .getByRole('region', { name: 'Room' })
    .getByRole('button', { name: /Furnish within a budget/ })
  // The room was picked in the rooms list, on the left: its card on the right comes after it.
  await tabTo(furnish)
  await page.keyboard.press('Enter')
  const panel = panelOf(page)
  await expect(panel).toBeFocused()
  const amount = panel.getByRole('textbox', { name: 'Budget in CZK' })
  await tabTo(amount)
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('29000')
  await page.keyboard.press('Enter')
  await expect(panel.getByRole('meter')).toHaveAttribute(
    'aria-valuetext',
    /^CZK\s25,000 of CZK\s29,000$/,
  )
  const swap = rowOf(page, 'Sofa').getByRole('button', { name: 'Swap Sofa' })
  await tabTo(swap)
  await page.keyboard.press('Enter')
  await expect(swap).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press(tab)
  await page.keyboard.press('Escape')
  await expect(swap).toHaveAttribute('aria-expanded', 'false')
  await expect(swap).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(furnish).toBeFocused()
})

test('speaks Czech on /cs/editor', async ({ page }) => {
  await openLivingRoom(page, 30_000)
  await page.goto(page.url().replace(/\/projects\//, '/cs/projects/'))
  await (
    await showLeftTab(page, 'Projekt')
  )
    .getByRole('region', { name: 'Místnosti' })
    .getByRole('button', { name: /^Living room/ })
    .click()
  await page.keyboard.press('k')
  await expect(
    page.getByRole('dialog', { name: 'Zařídit v rámci rozpočtu' }),
  ).toBeVisible()
})

test('a room with nothing to furnish opens the panel from its card, which says so', async ({
  page,
}) => {
  await openLivingRoom(page, 30_000, { onlyChosen: true })
  const furnish = page
    .getByRole('region', { name: 'Room' })
    .getByRole('button', { name: /Furnish within a budget/ })
  await expect(furnish).toBeEnabled()
  await furnish.click()
  const panel = panelOf(page)
  await expect(panel.getByText('Nothing to furnish here')).toBeVisible()
  await expect(panel.getByTestId('room-budget-fixed')).toContainText(
    'Oak TV stand',
  )
  await expect(panel.getByRole('button', { name: /^Apply all/ })).toHaveCount(0)
})

test('a budget in another currency than the market is not used, and passing through the field writes nothing (Review Focus 6)', async ({
  page,
}) => {
  await page.route('**/api/catalogue/market', (route) =>
    route.fulfill({
      json: { status: 'ok', market: null, visitorMarket: 'sk' },
    }),
  )
  await openLivingRoom(page, 30_000)
  const roomCard = page.getByRole('region', { name: 'Room' })
  await page.keyboard.press('k')
  const panel = panelOf(page)
  await expect(panel).toContainText(
    'Your budget is in CZK; this catalogue is in EUR',
  )
  const amount = panel.getByRole('textbox', { name: 'Budget in EUR' })
  await expect(amount).toHaveValue('')
  await amount.focus()
  await amount.blur()
  await expect(roomCard.getByTestId('room-budget')).toContainText(
    /Budget CZK\s30,000/,
  )
  await expect(panel).toContainText(
    'Your budget is in CZK; this catalogue is in EUR',
  )
})

test('the slider writes the budget once let go, and a field only passed through keeps it', async ({
  page,
  trackedEvents,
}) => {
  await openLivingRoom(page, 30_000)
  await page.keyboard.press('k')
  const panel = panelOf(page)
  const roomCard = page.getByRole('region', { name: 'Room' })
  const slider = panel.getByRole('slider', { name: 'Budget' })
  // The slider takes a value only once the market (the currency) is known.
  await expect(slider).toBeEnabled()
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  await expect(roomCard.getByTestId('room-budget')).toContainText(
    /Budget CZK\s30,100/,
  )
  const amount = panel.getByRole('textbox', { name: 'Budget in CZK' })
  await amount.focus()
  await amount.blur()
  await expect(roomCard.getByTestId('room-budget')).toContainText(
    /Budget CZK\s30,100/,
  )
  // The funnel's step: the budget changed once (the plan opened with one, which is no step).
  await leavePage(page)
  await expect
    .poll(() => trackedEvents.filter((name) => name === 'budget_set'))
    .toEqual(['budget_set'])
})
