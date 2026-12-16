// Aids while drawing (first users' feedback, slices 3.3 to 3.5): the tape measure, what a point has
// caught, and an exact length typed between two clicks.
import { expect, test } from './fixtures'
import { openFurnitureRoom } from './support/editorPanels'
import type { Page } from '@playwright/test'

test.use({ account: 'signed-in' })

/** Points of the canvas from its middle; 100 px is 1 m. Asked again once a room has taken the line over an empty plan away. */
async function pointsOf(page: Page) {
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  return {
    at: (dx: number, dy: number) => ({ x: x + dx, y: y + dy }),
    top: box.y,
    canvas,
  }
}
async function open(page: Page) {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  return pointsOf(page)
}
/** A room of 4 × 3 m around the middle, and the canvas as it is with it. */
async function openWithRoom(page: Page) {
  const { at, top, canvas } = await open(page)
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  const [from, to] = [at(-200, -150), at(200, 150)]
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 4 })
  await page.mouse.up()
  await expect(
    page.getByRole('link', { name: /Start from the size/ }),
  ).toHaveCount(0)
  // The plan moved up with the canvas.
  const moved = (await pointsOf(page)).top - top
  return { at: (dx: number, dy: number) => at(dx, dy + moved), canvas }
}
const hint = (page: Page, text: string) =>
  expect(page.getByRole('status').filter({ hasText: text })).toBeVisible()

test('a room with two clicks and its sides typed, then a wall of an exact length', async ({
  page,
}) => {
  const { at, canvas } = await open(page)
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  const corner = at(-200, -150)
  await page.mouse.click(corner.x, corner.y)
  const other = at(100, 100)
  await page.mouse.move(other.x, other.y)
  await hint(page, 'or type two sides in cm')
  // 2 and 3 switch the views elsewhere: not while a shape is open.
  await page.keyboard.press('4')
  const entry = page.getByTestId('length-entry')
  await expect(entry).toBeFocused()
  await expect(entry).toHaveValue('4')
  await page.keyboard.type('12')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert')).toContainText('Type two sides')
  await page.keyboard.type(' 305')
  await page.keyboard.press('Enter')
  await expect(entry).toHaveCount(0)
  await expect(canvas).toBeFocused()
  await expect(
    page.getByRole('button', { name: /412 cm/ }).first(),
  ).toBeVisible()

  await page.keyboard.press('w')
  const start = (await pointsOf(page)).at(300, 0)
  await page.mouse.click(start.x, start.y)
  await page.mouse.move(start.x, start.y + 120, { steps: 3 })
  await page.keyboard.press('2')
  await expect(entry).toHaveValue('2')
  // Escape closes the field and keeps the wall being drawn.
  await page.keyboard.press('Escape')
  await expect(entry).toHaveCount(0)
  await hint(page, 'Click the other end')
  await page.keyboard.press('3')
  await page.keyboard.type('17,5')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Length, cm')).toHaveValue('317.5')
})

test('what the point has caught is said beside it', async ({ page }) => {
  const { at } = await openWithRoom(page)
  const label = page.getByTestId('catch-label')
  // A second room begun at the corner of the first.
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  const corner = at(-198, -148)
  await page.mouse.move(corner.x, corner.y)
  await expect(label).toHaveText('Corner')
  await page.keyboard.press('w')
  const middle = at(3, -148)
  await page.mouse.move(middle.x, middle.y)
  await expect(label).toHaveText('Middle of the wall')
  const side = at(-70, -148)
  await page.mouse.move(side.x, side.y)
  await expect(label).toHaveText('On the wall')
  await page.keyboard.press('Escape')
  await expect(label).toHaveCount(0)
})

test('the tape measures the gap between two clicks, and from a piece by the keyboard', async ({
  page,
}) => {
  const { at, canvas } = await openWithRoom(page)

  const measure = page.getByRole('button', { name: 'Measure' })
  await measure.click()
  await expect(measure).toHaveAttribute('aria-pressed', 'true')
  await hint(page, 'Click where to measure from')
  const left = at(-197, 20)
  await page.mouse.click(left.x, left.y)
  // Near the other wall, a little lower: the tape goes square to it.
  const right = at(197, 26)
  await page.mouse.move(right.x, right.y)
  const length = page.getByTestId('tape-length')
  await expect(length).toHaveText('400')
  await page.mouse.click(right.x, right.y)
  await hint(page, '400. Click to measure again')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(measure).toHaveAttribute('aria-pressed', 'false')

  await openFurnitureRoom(page, 'Living room')
  await page.getByRole('button', { name: /^Add Armchair|^Armchair/ }).click()
  await canvas.focus()
  await page.keyboard.press('m')
  await hint(page, 'Armchair to a wall of Room 1')
  const first = await length.textContent()
  await page.keyboard.press('n')
  await page.keyboard.press('n')
  await expect(length).not.toHaveText(first ?? '')
  // Escape gives the piece back.
  await page.keyboard.press('Escape')
  await expect(page.getByRole('region', { name: 'Item' })).toBeVisible()
})
