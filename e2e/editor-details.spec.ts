import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

interface Origin {
  x: number
  y: number
}

/**
 * Opens the editor and returns the screen position of the plan origin (the canvas centre). 100 px is 1 m.
 * The left panel shows "Project", where the list of rooms is, unless `project` is false.
 */
async function openEditor(page: Page, project = true): Promise<Origin> {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  if (project) await showLeftTab(page, 'Project')
  const box = await page
    .getByRole('application', { name: 'Floor plan canvas' })
    .boundingBox()
  if (!box) throw new Error('canvas has no size')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function drag(
  page: Page,
  origin: Origin,
  from: [number, number],
  to: [number, number],
) {
  await page.mouse.move(origin.x + from[0], origin.y + from[1])
  await page.mouse.down()
  await page.mouse.move(origin.x + to[0], origin.y + to[1], { steps: 5 })
  await page.mouse.up()
}

async function drawRect(
  page: Page,
  origin: Origin,
  from: [number, number],
  to: [number, number],
) {
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await drag(page, origin, from, to)
}

async function drawByPoints(
  page: Page,
  origin: Origin,
  corners: Array<[number, number]>,
) {
  await page.getByRole('button', { name: 'Room by points' }).click()
  for (const [x, y] of corners)
    await page.mouse.click(origin.x + x, origin.y + y)
}

const rooms = (page: Page) => page.getByRole('region', { name: 'Rooms' })

test('Space and drag pans instead of drawing, right after picking a tool', async ({
  page,
}) => {
  const origin = await openEditor(page)
  await page.getByRole('button', { name: 'Room', exact: true }).click()

  await page.keyboard.down('Space')
  await drag(page, origin, [-200, -150], [200, 150])
  await page.keyboard.up('Space')
  await expect(rooms(page)).toHaveCount(0)

  // Without Space the same drag draws; the plan moved by (400, 300) px, the room size is the same.
  await drag(page, origin, [-200, -150], [200, 150])
  await expect(rooms(page)).toContainText('12.00 m²')
})

test('a double click finishes a room by points even when the clicks are a pixel apart', async ({
  page,
}) => {
  const origin = await openEditor(page)
  await drawByPoints(page, origin, [
    [-200, -200],
    [200, -200],
    [200, 200],
  ])
  // Last corner: two clicks on either side of a grid-cell boundary.
  await page.mouse.click(origin.x - 196, origin.y + 200)
  await page.mouse.click(origin.x - 194, origin.y + 200, { clickCount: 2 })

  await expect(rooms(page)).toContainText('Room 1')
  await expect(page.getByTestId('corner-handle')).toHaveCount(4)
})

test('Escape during a drag cancels the room', async ({ page }) => {
  const origin = await openEditor(page)
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(origin.x - 200, origin.y - 150)
  await page.mouse.down()
  await page.mouse.move(origin.x + 100, origin.y + 100, { steps: 3 })
  await page.keyboard.press('Escape')
  await page.mouse.move(origin.x + 200, origin.y + 150, { steps: 3 })
  await page.mouse.up()

  await expect(rooms(page)).toHaveCount(0)
})

test('a typed length the room cannot take is refused with a message', async ({
  page,
}) => {
  const origin = await openEditor(page)
  await drawByPoints(page, origin, [
    [-200, -200],
    [200, -200],
    [200, 0],
    [0, 0],
    [0, 200],
    [-200, 200],
    [-200, -200],
  ])
  await expect(rooms(page)).toContainText('12.00 m²')

  // Halving the top wall would fold the L-shape onto itself.
  await page.getByRole('button', { name: /^Wall 1, 400 cm/ }).click()
  const input = page.getByRole('textbox', { name: 'Length in centimetres' })
  await input.fill('200')
  await input.press('Enter')

  await expect(page.getByRole('alert')).toHaveText(/does not make walls cross/)
  await expect(input).toBeVisible()
  await input.press('Escape')
  await expect(rooms(page)).toContainText('12.00 m²')
  // Escape closed the input only; the room is still selected.
  await expect(page.getByTestId('corner-handle')).toHaveCount(6)
})

test('keyboard focus stays in the editor when a control disappears', async ({
  page,
}) => {
  const origin = await openEditor(page)
  await drawRect(page, origin, [-200, -150], [200, 150])

  // After typing a length, focus returns to the dimension button.
  await page.getByTestId('dimension-button').first().click()
  await page
    .getByRole('textbox', { name: 'Length in centimetres' })
    .press('Enter')
  await expect(page.getByTestId('dimension-button').first()).toBeFocused()

  // After deleting a corner, focus goes to the plan and shortcuts keep working.
  await page.getByTestId('corner-handle').first().focus()
  await page.keyboard.press('Delete')
  await expect(page.getByTestId('corner-handle')).toHaveCount(3)
  await expect(
    page.getByRole('application', { name: 'Floor plan canvas' }),
  ).toBeFocused()
  await page.keyboard.press('Delete')
  await expect(rooms(page)).toHaveCount(0)
})

test('new rooms never reuse the number of a deleted one', async ({ page }) => {
  const origin = await openEditor(page)
  await drawRect(page, origin, [-300, -150], [-100, 50])
  await drawRect(page, origin, [0, -150], [200, 50])
  await rooms(page)
    .getByRole('button', { name: /Room 1/ })
    .click()
  await page.getByRole('button', { name: 'Delete room' }).click()

  await drawRect(page, origin, [-300, 150], [-100, 250])
  await expect(rooms(page).getByRole('button')).toHaveText([/Room 2/, /Room 3/])
})

test('dragging a room next to another one snaps it to the neighbour wall', async ({
  page,
}) => {
  const origin = await openEditor(page)
  await drawRect(page, origin, [-300, -150], [-100, 50])
  await drawRect(page, origin, [100, -150], [300, 50])
  const firstDimension = page.getByTestId('dimension-button').first()
  const before = await firstDimension.boundingBox()

  // Drag the second room 183 px left: its left wall would be 2 px short of the neighbour's
  // outer wall (at -85 px). It snaps there, which is not on the 10 px grid.
  await drag(page, origin, [200, -50], [17, -50])
  const after = await firstDimension.boundingBox()
  expect(Math.round((after?.x ?? 0) - (before?.x ?? 0))).toBe(-185)
})

test('the toolbar and the right panel do not overlap on a tablet', async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  const origin = await openEditor(page, false)
  await drawRect(page, origin, [-200, -150], [200, 150])

  const deleteButton = await page
    .getByRole('button', { name: 'Delete room' })
    .boundingBox()
  const right = (deleteButton?.x ?? 0) + (deleteButton?.width ?? 0)
  // Below 1024 px the panel waits behind "Show panel": neither covers the toolbar.
  const show = page.getByRole('button', { name: 'Show panel' })
  expect(right).toBeLessThan((await show.boundingBox())?.x ?? 0)
  await show.click()
  const panel = await page
    .getByRole('complementary', { name: 'Selection' })
    .boundingBox()
  expect(right).toBeLessThan(panel?.x ?? 0)
})

test('lists the keyboard shortcuts behind the ? key', async ({ page }) => {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  await canvas.focus()
  await page.keyboard.press('?')
  const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(dialog).toContainText('Room by points')
  await expect(dialog).toContainText('Ctrl+Shift+Z')

  // Keys typed while the list is open are not editor commands.
  await page.keyboard.press('r')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(
    page.getByRole('button', { name: 'Select', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click()
  await expect(dialog).toBeVisible()
})
