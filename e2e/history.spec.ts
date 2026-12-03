import { expect, test } from './fixtures'
import { openFurnitureRoom, showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

/** The list of furniture that is on the plan. */
const placedIn = (page: Page) =>
  page.getByRole('region', { name: 'Furniture on the plan' })

/** Opens the editor and draws a 4 x 3 m room around the plan origin (100 px is 1 m). */
async function openEditorWithRoom(page: Page) {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  const originX = box.x + box.width / 2
  const originY = box.y + box.height / 2
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(originX - 200, originY - 150)
  await page.mouse.down()
  await page.mouse.move(originX + 200, originY + 150, { steps: 5 })
  await page.mouse.up()
  return { canvas, originX, originY }
}

test('undoes and redoes with the keyboard and the toolbar', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  await showLeftTab(page, 'Project')
  const rooms = page.getByRole('region', { name: 'Rooms' })
  const undo = page.getByRole('button', { name: 'Undo' })
  const redo = page.getByRole('button', { name: 'Redo' })
  await expect(rooms).toContainText('12.00 m²')
  await expect(redo).toHaveAttribute('aria-disabled', 'true')

  // Make the room wider by typing a wall length.
  await page.getByTestId('dimension-button').first().click()
  await page.getByTestId('dimension-input').fill('500')
  await page.getByTestId('dimension-input').press('Enter')
  await expect(rooms).toContainText('15.00 m²')

  await editor.canvas.focus()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(rooms).toContainText('12.00 m²')
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(rooms).toContainText('15.00 m²')

  await undo.click()
  await undo.click()
  await expect(rooms).toBeHidden()
  await expect(undo).toHaveAttribute('aria-disabled', 'true')
  await redo.click()
  await expect(rooms).toContainText('12.00 m²')
})

test('a whole drag is one step to undo', async ({ page }) => {
  const editor = await openEditorWithRoom(page)
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await openFurnitureRoom(page, 'Dining')
  await furniture.getByRole('button', { name: 'Chair', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Item' })

  // Drag the chair through many pointer positions, then turn it with a held key.
  await page.mouse.move(editor.originX, editor.originY)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 120, editor.originY + 60, {
    steps: 12,
  })
  await page.mouse.up()
  await page.keyboard.down('e')
  await page.keyboard.down('e')
  await page.keyboard.down('e')
  await page.keyboard.up('e')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('45')

  // One step takes back the whole turn, the next one the whole drag: the chair is back where it was added.
  await page.keyboard.press('ControlOrMeta+z')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('0')
  await page.keyboard.press('ControlOrMeta+z')
  await page.mouse.click(editor.originX + 120, editor.originY + 60)
  await expect(panel).toBeHidden()
  await page.mouse.click(editor.originX, editor.originY)
  await expect(panel).toBeVisible()

  // Another step removes the chair itself.
  await page.keyboard.press('ControlOrMeta+z')
  await expect(panel).toBeHidden()
  await showLeftTab(page, 'Project')
  await expect(placedIn(page)).toBeHidden()
})

test('two arrow keys held together are one step, and Alt does not split a drag', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await openFurnitureRoom(page, 'Dining')
  await furniture.getByRole('button', { name: 'Chair', exact: true }).click()
  await expect(editor.canvas).toBeFocused()

  // Right is held, Down joins and keeps repeating after Right is released.
  await page.keyboard.down('ArrowRight')
  await page.keyboard.down('ArrowDown')
  await page.keyboard.up('ArrowRight')
  for (let repeat = 0; repeat < 5; repeat++)
    await page.keyboard.down('ArrowDown')
  await page.keyboard.up('ArrowDown')

  // Then a drag during which Alt (snapping off) is pressed and released.
  await page.mouse.move(editor.originX + 10, editor.originY + 60)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 60, editor.originY + 90, { steps: 4 })
  await page.keyboard.down('Alt')
  await page.mouse.move(editor.originX + 113, editor.originY + 127, {
    steps: 4,
  })
  await page.keyboard.up('Alt')
  await page.mouse.up()

  // Two steps back and the chair is where it was added: a click at the origin finds it.
  await page.keyboard.press('ControlOrMeta+z')
  await page.keyboard.press('ControlOrMeta+z')
  await page.keyboard.press('Escape')
  const panel = page.getByRole('region', { name: 'Item' })
  await expect(panel).toBeHidden()
  await page.mouse.click(editor.originX, editor.originY)
  await expect(panel).toBeVisible()
  // A third step removes the chair.
  await page.keyboard.press('ControlOrMeta+z')
  await showLeftTab(page, 'Project')
  await expect(placedIn(page)).toBeHidden()
})

test('an undone rename stays undone', async ({ page }) => {
  const editor = await openEditorWithRoom(page)
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Sofa', exact: true })
    .click()
  const panel = page.getByRole('region', { name: 'Item' })
  await panel.getByLabel('Name').fill('Couch')
  await panel.getByLabel('Name').press('Enter')
  await showLeftTab(page, 'Project')
  await expect(placedIn(page).getByRole('button')).toHaveText(/Couch/)

  await editor.canvas.focus()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(panel.getByLabel('Name')).toHaveValue('Sofa')
  // Deselecting must not bring the old text back.
  await page.keyboard.press('Escape')
  await expect(placedIn(page).getByRole('button')).toHaveText(/Sofa/)
  await expect(page.getByRole('button', { name: 'Redo' })).toHaveAttribute(
    'aria-disabled',
    'false',
  )
})
