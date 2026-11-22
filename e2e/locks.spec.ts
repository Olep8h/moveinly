import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

async function openEditor(page: Page) {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(page).toHaveURL(/\/projects\//)
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  return {
    canvas,
    originX: box.x + box.width / 2,
    originY: box.y + box.height / 2,
  }
}
const placed = (page: Page) =>
  page.getByRole('region', { name: 'Furniture on the plan' })
const rooms = (page: Page) =>
  page.getByRole('region', { name: 'Rooms' }).getByRole('button')

test('a locked piece of furniture stays where it is until it is unlocked', async ({
  page,
}) => {
  const editor = await openEditor(page)
  await page
    .getByRole('region', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Add: Sofa' })
    .click()
  const panel = page.getByRole('region', { name: 'Item' })
  await expect(page.getByTestId('item-resize-handle').first()).toBeVisible()

  await editor.canvas.focus()
  await page.keyboard.press('l')
  await expect(panel.getByTestId('selection-lock')).toHaveText('Unlock')
  await expect(page.getByTestId('lock-badge')).toBeVisible()
  // Nothing to drag it by, and a mark in the list.
  await expect(page.getByTestId('item-resize-handle')).toHaveCount(0)
  await expect(placed(page).getByText('locked')).toBeAttached()
  await expect(page.getByText(/Locked: it cannot be moved/)).toBeVisible()

  // Typing a size, the arrows and Delete change nothing, and the hint says why.
  await panel.getByLabel('Width, cm').fill('100')
  await panel.getByLabel('Width, cm').press('Enter')
  await expect(page.getByText(/This is locked/)).toBeVisible()
  await editor.canvas.focus()
  await page.keyboard.press('Delete')
  await expect(
    placed(page).getByRole('button', { name: /Sofa.*220 × 95/ }),
  ).toBeVisible()

  // Dragging it moves the view, not the sofa.
  await page.mouse.move(editor.originX, editor.originY)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 80, editor.originY + 40, { steps: 4 })
  await page.mouse.up()
  await expect(
    placed(page).getByRole('button', { name: /Sofa.*220 × 95/ }),
  ).toBeVisible()

  // Unlocked from the panel, it can be deleted. One step back, and it is there again.
  await panel.getByTestId('selection-lock').click()
  await expect(page.getByTestId('lock-badge')).toHaveCount(0)
  await editor.canvas.focus()
  await page.keyboard.press('Delete')
  await expect(placed(page)).toHaveCount(0)
})

test('with the building locked the walls stay put and furniture is still free', async ({
  page,
}) => {
  const editor = await openEditor(page)
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(editor.originX - 200, editor.originY - 150)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 200, editor.originY + 150, {
    steps: 5,
  })
  await page.mouse.up()
  await expect(rooms(page).first()).toContainText('12.00 m²')

  await page.getByTestId('structure-lock').click()
  await expect(page.getByTestId('structure-lock')).toHaveText(
    'Unlock rooms, walls, doors and windows',
  )
  // The room is selected: no fields for its sides, no corner handles, a lock instead.
  await expect(page.getByTestId('dimension-button')).toHaveCount(0)
  await expect(page.getByTestId('lock-badge')).toBeVisible()

  // A drag over its right wall moves nothing.
  await page.mouse.move(editor.originX + 207, editor.originY)
  await expect(page.getByText(/Drag to move this wall/)).toBeHidden()
  await page.mouse.down()
  await page.mouse.move(editor.originX + 307, editor.originY, { steps: 5 })
  await page.mouse.up()
  await expect(rooms(page).first()).toContainText('12.00 m²')
  await editor.canvas.focus()
  await page.keyboard.press('Delete')
  await expect(rooms(page)).toHaveCount(1)

  // Furniture is added and moved as before.
  await page
    .getByRole('region', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Add: Armchair' })
    .click()
  await expect(page.getByTestId('item-resize-handle').first()).toBeVisible()
  await expect(page.getByTestId('lock-badge')).toHaveCount(0)

  // Kept with the project.
  await page.waitForTimeout(1500)
  await page.reload()
  await expect(page.getByTestId('structure-lock')).toHaveText(
    'Unlock rooms, walls, doors and windows',
  )
  await page.getByTestId('structure-lock').click()
  await rooms(page).first().click()
  await expect(page.getByTestId('dimension-button').first()).toBeVisible()
})
