import { expect, test } from './fixtures'
import { openFurnitureRoom, showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

/** Opens the editor and returns the screen position of the plan origin (the canvas centre); 100 px is 1 m. */
async function openEditor(page: Page) {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  return {
    canvas,
    originX: box.x + box.width / 2,
    originY: box.y + box.height / 2,
  }
}

test('places a column, reshapes it, and furniture standing in it is flagged', async ({
  page,
}) => {
  const editor = await openEditor(page)
  await page.getByRole('button', { name: 'Column', exact: true }).click()
  await expect(page.getByText('Click where the column stands.')).toBeVisible()
  await page.mouse.click(editor.originX + 100, editor.originY)

  const panel = page.getByRole('region', { name: 'Column' })
  await expect(panel.getByLabel('Width, cm')).toHaveValue('30')
  await expect(
    panel.getByRole('button', { name: 'Rectangular' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await panel.getByRole('button', { name: 'Round' }).click()
  await panel.getByLabel('Width, cm').fill('40')
  await panel.getByLabel('Width, cm').press('Enter')
  await panel.getByLabel('Depth, cm').fill('40')
  await panel.getByLabel('Depth, cm').press('Enter')
  await expect(
    page.getByRole('button', { name: 'Select', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')

  // A chair dropped onto the column cannot stand there.
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await openFurnitureRoom(page, 'Dining')
  await furniture
    .getByRole('button', { name: 'Chair', exact: true })
    .dragTo(editor.canvas, {
      targetPosition: await (async () => {
        const box = await editor.canvas.boundingBox()
        if (!box) throw new Error('canvas has no size')
        return { x: editor.originX + 110 - box.x, y: editor.originY - box.y }
      })(),
    })
  await expect(
    (await showLeftTab(page, 'Project')).getByRole('region', {
      name: 'Furniture on the plan',
    }),
  ).toContainText('overlaps')
})

test('adds, moves and deletes a column from the keyboard', async ({ page }) => {
  const editor = await openEditor(page)
  await editor.canvas.focus()
  await page.keyboard.press('c')
  await page.keyboard.press('Enter')
  const panel = page.getByRole('region', { name: 'Column' })
  await expect(panel).toBeVisible()

  // Deselect, find it again by walking the plan, nudge it, and delete it.
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await page.keyboard.press('n')
  await expect(panel).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Delete')
  await expect(panel).toBeHidden()

  await page.keyboard.press('ControlOrMeta+z')
  await page.keyboard.press('n')
  await expect(panel).toBeVisible()
})

test('resizes, turns and copies a column like furniture', async ({ page }) => {
  const editor = await openEditor(page)
  await editor.canvas.focus()
  await page.keyboard.press('c')
  await page.keyboard.press('Enter')
  const panel = page.getByRole('region', { name: 'Column' })
  await expect(panel.getByLabel('Width, cm')).toHaveValue('30')

  // The front right corner handle, from the keyboard: 10 cm wider and deeper.
  await page
    .getByRole('button', { name: /^Resize: front right corner/ })
    .focus()
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowDown')
  await expect(panel.getByLabel('Width, cm')).toHaveValue('40')
  await expect(panel.getByLabel('Depth, cm')).toHaveValue('40')

  await editor.canvas.focus()
  await page.keyboard.press('e')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('15')

  // Shift+F10 opens the menu on its first action: Duplicate.
  await page.keyboard.press('Shift+F10')
  const menu = page.getByRole('menu', { name: 'Actions for the selection' })
  await expect(menu.getByRole('menuitem', { name: /Duplicate/ })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(menu).toBeHidden()
  // The copy is selected; deleting it leaves the original, found again with N.
  await page.keyboard.press('Delete')
  await expect(panel).toBeHidden()
  await page.keyboard.press('n')
  await expect(panel.getByLabel('Width, cm')).toHaveValue('40')
})

test('reaches a column hidden under furniture with Alt + click', async ({
  page,
}) => {
  const editor = await openEditor(page)
  // A wardrobe in the middle of the view, then a column added in the same place:
  // furniture is drawn over the building, so the wardrobe covers the column.
  await openFurnitureRoom(page, 'Bedroom')
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Wardrobe', exact: true })
    .click()
  await page.keyboard.press('c')
  await page.keyboard.press('Enter')
  await page.mouse.click(editor.originX, editor.originY)
  const item = page.getByRole('region', { name: 'Item' })
  const column = page.getByRole('region', { name: 'Column' })
  await expect(item).toBeVisible()

  await page.keyboard.down('Alt')
  await page.mouse.click(editor.originX, editor.originY)
  await page.keyboard.up('Alt')
  await expect(column).toBeVisible()
  // A plain click picks the wardrobe on top again.
  await page.mouse.click(editor.originX, editor.originY)
  await expect(item).toBeVisible()

  // Alt + drag is still "move without snapping", and it moves the thing on top:
  // the wardrobe goes, the column stays where it was.
  await page.keyboard.down('Alt')
  await page.mouse.move(editor.originX, editor.originY)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 203, editor.originY + 7, { steps: 6 })
  await page.mouse.up()
  await page.keyboard.up('Alt')
  await expect(item).toBeVisible()
  await page.mouse.click(editor.originX, editor.originY)
  await expect(column).toBeVisible()
})
