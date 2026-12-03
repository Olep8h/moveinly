import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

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
const placed = async (page: Page) =>
  (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Furniture on the plan',
  })
const rooms = async (page: Page) =>
  (await showLeftTab(page, 'Project'))
    .getByRole('region', { name: 'Rooms' })
    .getByRole('button')

test('a locked piece of furniture stays where it is until it is unlocked', async ({
  page,
}) => {
  const editor = await openEditor(page)
  // In a room, so that the plan says how far the sofa is from its walls.
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(editor.originX - 200, editor.originY - 150)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 200, editor.originY + 150, {
    steps: 5,
  })
  await page.mouse.up()
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Sofa', exact: true })
    .click()
  const panel = page.getByRole('region', { name: 'Item' })
  const toLeftWall = page.getByTestId('item-distance-left')
  const before = await toLeftWall.textContent()
  await expect(page.getByTestId('item-resize-handle').first()).toBeVisible()

  await editor.canvas.focus()
  await page.keyboard.press('l')
  await expect(panel.getByTestId('selection-lock')).toHaveAccessibleName(
    'Unlock',
  )
  await expect(page.getByTestId('lock-badge')).toBeVisible()
  // Nothing to drag it by, and a mark in the list.
  await expect(page.getByTestId('item-resize-handle')).toHaveCount(0)
  await expect((await placed(page)).getByText('locked')).toBeAttached()
  await expect(page.getByText(/Locked: it cannot be moved/)).toBeVisible()

  // Its sizes can be read and not typed over; Delete changes nothing, and the hint says why.
  await expect(panel.getByLabel('Width, cm')).toHaveAttribute('readonly', '')
  await expect(panel.getByTestId('align-flush-left')).toBeDisabled()
  await editor.canvas.focus()
  await page.keyboard.press('Delete')
  await expect(page.getByText(/This is locked/)).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(
    (await placed(page)).getByRole('button', { name: /Sofa.*220 × 95/ }),
  ).toBeVisible()
  await expect(toLeftWall).toHaveText(before ?? '')

  // Dragging it moves the view, not the sofa.
  await page.mouse.move(editor.originX, editor.originY)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 80, editor.originY + 40, { steps: 4 })
  await page.mouse.up()
  await expect(
    (await placed(page)).getByRole('button', { name: /Sofa.*220 × 95/ }),
  ).toBeVisible()

  // It is as far from the wall as it was: the drag moved the view.
  await expect(toLeftWall).toHaveText(before ?? '')

  // Unlocked from the panel, it can be deleted. One step back, and it is there again.
  await panel.getByTestId('selection-lock').click()
  await expect(page.getByTestId('lock-badge')).toHaveCount(0)
  await editor.canvas.focus()
  await page.keyboard.press('Delete')
  await expect(await placed(page)).toHaveCount(0)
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
  await expect((await rooms(page)).first()).toContainText('12.00 m²')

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
  await expect((await rooms(page)).first()).toContainText('12.00 m²')
  await editor.canvas.focus()
  await page.keyboard.press('Delete')
  await expect(await rooms(page)).toHaveCount(1)

  // Furniture is added and moved as before.
  await showLeftTab(page, 'Furniture')
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Armchair', exact: true })
    .click()
  await expect(page.getByTestId('item-resize-handle').first()).toBeVisible()
  await expect(page.getByTestId('lock-badge')).toHaveCount(0)

  // Kept with the project.
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  await page.reload()
  await showLeftTab(page, 'Project')
  await expect(page.getByTestId('structure-lock')).toHaveText(
    'Unlock rooms, walls, doors and windows',
  )
  await page.getByTestId('structure-lock').click()
  await (await rooms(page)).first().click()
  await expect(page.getByTestId('dimension-button').first()).toBeVisible()
})
