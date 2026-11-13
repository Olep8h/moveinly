import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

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

test('adds a furniture item and edits it in the panel', async ({ page }) => {
  await openEditor(page)
  const furniture = page.getByRole('region', { name: 'Furniture' })
  await furniture.getByRole('button', { name: 'Add: Sofa' }).click()

  const panel = page.getByRole('region', { name: 'Item' })
  await expect(panel.getByLabel('Name')).toHaveValue('Sofa')
  await expect(panel.getByLabel('Width, cm')).toHaveValue('220')
  await expect(panel.getByLabel('Depth, cm')).toHaveValue('95')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('0')
  await expect(
    furniture.getByRole('button', { name: /Sofa 220 × 95/ }),
  ).toHaveAttribute('aria-pressed', 'true')

  await panel.getByLabel('Name').fill('Corner sofa')
  await panel.getByLabel('Name').press('Enter')
  await panel.getByLabel('Width, cm').fill('260')
  await panel.getByLabel('Width, cm').press('Enter')
  await expect(
    furniture.getByRole('button', { name: /Corner sofa 260 × 95/ }),
  ).toBeVisible()

  // Taller than the room.
  await panel.getByLabel('Height, cm').fill('300')
  await panel.getByLabel('Height, cm').press('Enter')
  await expect(panel.getByRole('alert')).toHaveText(
    'Enter at least 1 cm. The item must fit under the ceiling (260 cm).',
  )

  await panel.getByRole('button', { name: 'Rotate 90°' }).click()
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('90')
  await panel.getByLabel('Rotation, °').fill('-45')
  await panel.getByLabel('Rotation, °').press('Enter')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('315')
})

test('moves, rotates and deletes an item from the keyboard', async ({
  page,
}) => {
  const editor = await openEditor(page)
  const furniture = page.getByRole('region', { name: 'Furniture' })
  await furniture.getByRole('button', { name: 'Add: Bed' }).focus()
  await page.keyboard.press('Enter')
  const panel = page.getByRole('region', { name: 'Item' })
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('0')

  // Focus is on the plan after adding: Q and E turn the item.
  await expect(editor.canvas).toBeFocused()
  await page.keyboard.press('e')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('15')
  await page.keyboard.press('Shift+Q')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('285')

  // The rotate handle works with the arrow keys too.
  await page.getByRole('button', { name: /^Rotate\. Drag/ }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('300')

  // Deselect, then pick the item again from the list.
  await editor.canvas.focus()
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await furniture.getByRole('button', { name: /^Bed 160/ }).click()
  await expect(panel).toBeVisible()

  await editor.canvas.focus()
  await page.keyboard.press('Delete')
  await expect(panel).toBeHidden()
  await expect(furniture.getByText('On the plan')).toBeHidden()
})

test('drags an item, and warns when it overlaps a wall', async ({ page }) => {
  const editor = await openEditor(page)
  // A 5 x 3 m room around the origin.
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(editor.originX - 250, editor.originY - 150)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 250, editor.originY + 150, {
    steps: 5,
  })
  await page.mouse.up()

  const furniture = page.getByRole('region', { name: 'Furniture' })
  await furniture.getByRole('button', { name: 'Add: Table' }).click()
  await expect(
    page.getByText('Drag to move. Q and E rotate, or drag the round handle.'),
  ).toBeVisible()

  // The table (140 x 80 cm) is in the middle of the room. Drag it left until it crosses the wall.
  await page.mouse.move(editor.originX, editor.originY)
  await page.mouse.down()
  await page.mouse.move(editor.originX - 200, editor.originY, { steps: 8 })
  await page.mouse.up()
  await expect(
    page.getByText('This item overlaps a wall or another item.'),
  ).toBeVisible()
  await expect(
    furniture.getByRole('button', { name: /Table overlaps/ }),
  ).toBeVisible()

  // Drag it back near the wall: it snaps flush against the inner face and the warning goes.
  await page.mouse.move(editor.originX - 200, editor.originY)
  await page.mouse.down()
  await page.mouse.move(editor.originX - 177, editor.originY, { steps: 8 })
  await page.mouse.up()
  await expect(
    furniture.getByRole('button', { name: /Table 140 × 80/ }),
  ).toBeVisible()

  // Turn it with the round handle: drag the handle from behind the table to its right side.
  const handle = page.getByTestId('item-rotate-handle')
  const box = await handle.boundingBox()
  if (!box) throw new Error('no rotate handle')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(editor.originX - 80, editor.originY, { steps: 8 })
  await page.mouse.up()
  await expect(
    page.getByRole('region', { name: 'Item' }).getByLabel('Rotation, °'),
  ).toHaveValue('90')
})

test('duplicates an item beside the original', async ({ page }) => {
  await openEditor(page)
  const furniture = page.getByRole('region', { name: 'Furniture' })
  await furniture.getByRole('button', { name: 'Add: Chair' }).click()
  await page
    .getByRole('region', { name: 'Item' })
    .getByRole('button', { name: 'Duplicate' })
    .click()
  await expect(
    furniture.getByRole('button', { name: /^Chair 45/ }),
  ).toHaveCount(2)
  await expect(furniture.getByText('overlaps')).toBeHidden()
})
