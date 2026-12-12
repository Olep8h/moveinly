import { expect, test } from '../fixtures'
import {
  PHONE_FLAT,
  openPhoneFlat,
  screenPointOf,
  tapPlanAt,
} from '../support/phoneFlat'
import { storedItem } from '../support/storedPlan'

// The project on a phone (variant B, docs/plans/2026-12-12-mobile.md): a viewer that furnishes.
test.use({ account: 'signed-in', accountProjects: [PHONE_FLAT] })

const SOFA = { x: 2500, y: 3450 }
const BEDROOM = { x: 6000, y: 3500 }

test('the bar fits, and nothing on the plan draws', async ({ page }) => {
  await openPhoneFlat(page)
  const header = page.locator('header').first()
  // Finding 1: nothing runs past the bar, and the name can be read.
  const overflow = await header.evaluate(
    (element) => element.scrollWidth - element.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
  const name = page.getByTestId('project-name')
  await expect(name).toHaveValue('Karlín flat')
  expect((await name.boundingBox())?.width ?? 0).toBeGreaterThan(80)
  await expect(page.getByRole('button', { name: '3D' })).toBeVisible()
  await expect(page.getByTestId('shopping-open')).toBeVisible()
  await expect(page.getByTestId('phone-menu')).toBeVisible()
  // No drawing tools, no panels; the bar at the bottom instead.
  await expect(page.getByRole('group', { name: 'Tools' })).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Room', exact: true }),
  ).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Project' })).toHaveCount(0)
  await expect(page.getByTestId('phone-bar')).toBeVisible()
  // A key that starts drawing does nothing.
  await page.getByTestId('editor-canvas').focus()
  await page.keyboard.press('r')
  await expect(
    page.getByRole('status').filter({ hasText: 'draw a room' }),
  ).toHaveCount(0)
  // The rest is under "⋯".
  await page.getByTestId('phone-menu').click()
  await expect(
    page.getByRole('menuitem', { name: 'Export to file' }),
  ).toBeVisible()
  await expect(
    page.getByRole('menuitem', { name: /Language: Čeština/ }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
})

test('a tapped piece opens its sheet; it turns, moves and goes, and comes back with Undo', async ({
  page,
}) => {
  await openPhoneFlat(page)
  await tapPlanAt(page, SOFA)
  const sheet = page.getByTestId('item-sheet')
  await expect(sheet.getByRole('heading', { name: 'Sofa' })).toBeVisible()
  await expect(sheet.getByText('220 × 95 × 80 cm')).toBeVisible()
  await expect(sheet.getByTestId('item-sheet-product')).toHaveText(
    'Arlo 3-seat sofa',
  )
  // The tap selected the piece and did not move it.
  await expect
    .poll(() => storedItem(page, PHONE_FLAT.id, 'sofa'))
    .toMatchObject({ x: 2500, y: 3450, rotation: 0 })

  await sheet.getByTestId('item-sheet-rotate').click()
  await expect
    .poll(() => storedItem(page, PHONE_FLAT.id, 'sofa'))
    .toMatchObject({ rotation: 90 })

  await sheet.getByTestId('item-sheet-move').click()
  await sheet.getByTestId('item-move-left').click()
  await expect
    .poll(() => storedItem(page, PHONE_FLAT.id, 'sofa'))
    .toMatchObject({ x: 2490 })
  await sheet.getByRole('button', { name: '10 cm' }).click()
  await sheet.getByTestId('item-move-up').click()
  await expect
    .poll(() => storedItem(page, PHONE_FLAT.id, 'sofa'))
    .toMatchObject({ x: 2490, y: 3350 })
  // Against the wall on the left: the sofa turned 90° is 95 cm wide on the plan.
  await sheet.getByTestId('item-to-wall-left').click()
  await expect
    .poll(() => storedItem(page, PHONE_FLAT.id, 'sofa'))
    .toMatchObject({ x: 475 })
  await sheet.getByRole('button', { name: 'Done' }).click()

  await sheet.getByTestId('item-sheet-delete').click()
  await expect(sheet).toBeHidden()
  await expect.poll(() => storedItem(page, PHONE_FLAT.id, 'sofa')).toBeNull()
  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(undo).toBeFocused()
  await undo.click()
  await expect
    .poll(() => storedItem(page, PHONE_FLAT.id, 'sofa'))
    .toMatchObject({ x: 475 })
})

test('a piece is dragged only once it is selected', async ({ page }) => {
  await openPhoneFlat(page)
  const canvas = page.getByTestId('editor-canvas')
  const view = async () => (await canvas.getAttribute('data-view')) ?? ''
  const before = await view()
  // A drag on a piece that is not selected pans the view (the mouse stands in for a finger:
  // the plan reads both the same way).
  const at = await screenPointOf(page, SOFA)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + 40, at.y, { steps: 5 })
  await page.mouse.up()
  expect(await view()).not.toBe(before)
  await expect(page.getByTestId('item-sheet')).toBeHidden()
  // Selected, the same drag moves it.
  await tapPlanAt(page, SOFA)
  await expect(page.getByTestId('item-sheet')).toBeVisible()
  const from = await screenPointOf(page, SOFA)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x - 40, from.y, { steps: 5 })
  await page.mouse.up()
  await expect
    .poll(async () => (await storedItem(page, PHONE_FLAT.id, 'sofa'))?.x)
    .toBeLessThan(2500)
})

test('"Add furniture" puts a piece on the plan and opens its sheet', async ({
  page,
}) => {
  await openPhoneFlat(page)
  await page.getByRole('button', { name: 'Add furniture' }).click()
  const sheet = page.getByTestId('furniture-sheet')
  await expect(
    sheet.getByRole('heading', { name: 'Add furniture' }),
  ).toBeVisible()
  // The search is not focused: no keyboard over the list.
  await expect(sheet.getByRole('searchbox')).not.toBeFocused()
  await sheet.getByRole('button', { name: 'Armchair', exact: true }).click()
  await expect(sheet).toBeHidden()
  const itemSheet = page.getByTestId('item-sheet')
  await expect(
    itemSheet.getByRole('heading', { name: 'Armchair' }),
  ).toBeFocused()
})

test('"Change product" opens the catalogue full screen', async ({ page }) => {
  await page.route('**/api/catalogue', (route) =>
    route.fulfill({
      json: { status: 'ok', market: 'cz', results: [], nextCursor: null },
    }),
  )
  await openPhoneFlat(page)
  await tapPlanAt(page, SOFA)
  await page.getByTestId('item-sheet-finder').click()
  const finder = page.getByRole('dialog', { name: 'Find in catalogue' })
  await expect(finder).toBeVisible()
  const width = (await finder.boundingBox())?.width ?? 0
  expect(width).toBeGreaterThanOrEqual((page.viewportSize()?.width ?? 0) - 1)
})

test('a tapped room opens its sheet with "Furnish within a budget"', async ({
  page,
}) => {
  await page.route('**/api/catalogue', (route) =>
    route.fulfill({
      json: { status: 'ok', market: 'cz', results: [], nextCursor: null },
    }),
  )
  await openPhoneFlat(page)
  await tapPlanAt(page, BEDROOM)
  const sheet = page.getByTestId('room-sheet')
  await expect(sheet.getByRole('heading', { name: 'Bedroom' })).toBeVisible()
  await expect(sheet.getByText('Area: 14.00 m²')).toBeVisible()
  await sheet.getByRole('button', { name: 'Set a budget' }).click()
  await expect(
    page.getByRole('dialog', { name: 'Furnish within a budget' }),
  ).toBeVisible()
})

test('3D: the controls fit, and the walk starts with a tap', async ({
  page,
}) => {
  await openPhoneFlat(page)
  await page.getByRole('button', { name: '3D' }).click()
  const walk = page.getByRole('button', { name: 'Walk' })
  await expect(walk).toBeInViewport({ ratio: 1 })
  const controls = page.getByRole('group', { name: '3D view controls' })
  const box = await controls.boundingBox()
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(
    page.viewportSize()?.width ?? 0,
  )
  await walk.tap()
  await expect(
    page.getByRole('button', { name: 'Leave the walk' }),
  ).toBeVisible()
  await expect(page.getByTestId('view3d')).toHaveAttribute(
    'data-walk-room',
    /.+/,
  )
})
