import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

/**
 * Opens the editor with the left panel on "Project" (where the list of rooms is) and returns the
 * screen position of the plan origin (the canvas centre).
 */
async function openEditor(page: Page) {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  await showLeftTab(page, 'Project')
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  return {
    canvas,
    originX: box.x + box.width / 2,
    originY: box.y + box.height / 2,
  }
}

/** Draws a room with the Room tool. Offsets are in pixels from the plan origin; 100 px is 1 m. */
async function drawRoom(
  page: Page,
  origin: { originX: number; originY: number },
  from: [number, number],
  to: [number, number],
) {
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(origin.originX + from[0], origin.originY + from[1])
  await page.mouse.down()
  await page.mouse.move(origin.originX + to[0], origin.originY + to[1], {
    steps: 5,
  })
  await page.mouse.up()
}

test('draws a room by dragging and shows its size', async ({ page }) => {
  const editor = await openEditor(page)
  await expect(
    // The empty plan's hint carries a variant for a folded left panel too: the one in sight.
    page
      .getByText('Choose Room to draw your first room.')
      .filter({ visible: true }),
  ).toBeVisible()

  await drawRoom(page, editor, [-200, -150], [200, 150])

  const rooms = (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Rooms',
  })
  await expect(rooms.getByRole('button', { name: /Room 1/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(rooms).toContainText('12.00 m²')
  await expect(page.getByTestId('dimension-button')).toHaveText([
    '400 cm',
    '300 cm',
    '400 cm',
    '300 cm',
  ])
  // Drawing returns to the Select tool.
  await expect(
    page.getByRole('button', { name: 'Select', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
})

test('sets an exact wall length by typing', async ({ page }) => {
  const editor = await openEditor(page)
  await drawRoom(page, editor, [-200, -150], [200, 150])

  await page.getByTestId('dimension-button').first().click()
  const input = page.getByRole('textbox', { name: 'Length in centimetres' })
  await expect(input).toHaveValue('400')

  await input.fill('abc')
  await input.press('Enter')
  await expect(input).toHaveAttribute('aria-invalid', 'true')

  await input.fill('525,5')
  await input.press('Enter')
  await expect(page.getByTestId('dimension-button').first()).toHaveText(
    '525.5 cm',
  )
  await expect(page.getByRole('region', { name: 'Rooms' })).toContainText(
    '15.77 m²',
  )
})

test('moves a room by dragging and deletes it', async ({ page }) => {
  const editor = await openEditor(page)
  await drawRoom(page, editor, [-200, -150], [200, 150])
  const firstDimension = page.getByTestId('dimension-button').first()
  const before = await firstDimension.boundingBox()

  await page.mouse.move(editor.originX, editor.originY)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 100, editor.originY + 50, { steps: 5 })
  await page.mouse.up()

  const after = await firstDimension.boundingBox()
  expect(Math.round((after?.x ?? 0) - (before?.x ?? 0))).toBe(100)
  expect(Math.round((after?.y ?? 0) - (before?.y ?? 0))).toBe(50)

  await page.getByRole('button', { name: 'Delete room' }).click()
  await expect(page.getByRole('region', { name: 'Rooms' })).toHaveCount(0)
  await expect(
    // The empty plan's hint carries a variant for a folded left panel too: the one in sight.
    page
      .getByText('Choose Room to draw your first room.')
      .filter({ visible: true }),
  ).toBeVisible()
})

test('clicking empty space clears the selection', async ({ page }) => {
  const editor = await openEditor(page)
  await drawRoom(page, editor, [-200, -150], [200, 150])
  await expect(page.getByTestId('dimension-button')).toHaveCount(4)

  await page.mouse.click(editor.originX + 350, editor.originY + 250)
  await expect(page.getByTestId('dimension-button')).toHaveCount(0)

  await page.mouse.click(editor.originX, editor.originY)
  await expect(page.getByTestId('dimension-button')).toHaveCount(4)
})

test('adds, moves and deletes a room with the keyboard only', async ({
  page,
}) => {
  const { canvas } = await openEditor(page)
  await canvas.focus()

  await page.keyboard.press('r')
  await expect(
    page.getByRole('button', { name: 'Room', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Rooms' })).toContainText(
    '12.00 m²',
  )

  const firstDimension = page.getByTestId('dimension-button').first()
  const before = await firstDimension.boundingBox()
  await page.keyboard.press('ArrowRight')
  const after = await firstDimension.boundingBox()
  expect(Math.round((after?.x ?? 0) - (before?.x ?? 0))).toBe(10)

  await page.keyboard.press('Delete')
  await expect(page.getByRole('region', { name: 'Rooms' })).toHaveCount(0)
})

test('renames a room in its panel', async ({ page }) => {
  const editor = await openEditor(page)
  await drawRoom(page, editor, [-200, -150], [200, 150])
  const panel = page.getByRole('region', { name: 'Room', exact: true })
  await expect(panel.getByLabel('Name')).toHaveValue('Room 1')
  await expect(panel).toContainText('12.00 m²')
  await panel.getByLabel('Name').fill('Bedroom')
  await panel.getByLabel('Name').press('Enter')
  await expect(page.getByRole('region', { name: 'Rooms' })).toContainText(
    'Bedroom',
  )
})
