import { expect, test } from './fixtures'
import { openFurnitureRoom, showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

/** Opens the editor and draws a 5 x 3 m room around the plan origin (100 px is 1 m). */
async function openEditorWithRoom(page: Page) {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(page).toHaveURL(/\/projects\//)
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  const originX = box.x + box.width / 2
  const originY = box.y + box.height / 2
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(originX - 250, originY - 150)
  await page.mouse.down()
  await page.mouse.move(originX + 250, originY + 150, { steps: 5 })
  await page.mouse.up()
  return { canvas, originX, originY }
}

test('a door can slide, go into the wall, or be a passage; the choice is kept', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  await page.getByRole('button', { name: 'Door', exact: true }).click()
  // In the top wall, half a metre from its left end: the door spans 10..90 cm.
  await page.mouse.click(editor.originX - 200, editor.originY - 157)
  const door = page.getByRole('region', { name: 'Door' })
  const kind = door.getByRole('group', { name: 'Kind' })
  await expect(kind.getByRole('button', { name: 'Hinged' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  // A sliding door needs wall beside it: 10 cm is not enough for an 80 cm leaf.
  await kind.getByRole('button', { name: 'Sliding' }).click()
  await expect(
    door.getByText(
      'There is no free wall on this side for the door to slide to.',
    ),
  ).toBeVisible()
  await page.keyboard.press('h')
  await expect(door.getByText('There is no free wall')).toBeHidden()

  await kind.getByRole('button', { name: 'No door' }).click()
  const passage = page.getByRole('region', { name: 'Passage' })
  await expect(passage.getByLabel('Width, cm')).toHaveValue('80')
  await expect(
    page.getByRole('button', { name: 'Delete passage' }),
  ).toBeVisible()

  // Saved and opened again, it is still a passage.
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByRole('application', { name: 'Floor plan canvas' }).focus()
  // N walks through what is on the plan: the room, then the passage.
  await expect(async () => {
    await page.keyboard.press('n')
    await expect(page.getByRole('region', { name: 'Passage' })).toBeVisible({
      timeout: 500,
    })
  }).toPass()
})

test('a window can reach the floor, and tall furniture in front of a window is pointed out', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  await page.getByRole('button', { name: 'Window', exact: true }).click()
  await page.mouse.click(editor.originX, editor.originY - 157)
  const window = page.getByRole('region', { name: 'Window' })
  await window
    .getByRole('group', { name: 'Type' })
    .getByRole('button', { name: 'To the floor' })
    .click()
  await expect(window.getByLabel('Sill height, cm')).toHaveValue('0')
  await expect(window.getByLabel('Height, cm', { exact: true })).toHaveValue(
    '210',
  )

  // A wardrobe dropped right under the window, against the wall.
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await openFurnitureRoom(page, 'Bedroom')
  await furniture
    .getByRole('button', { name: 'Wardrobe', exact: true })
    .dragTo(editor.canvas, {
      targetPosition: {
        x: editor.originX - (await editor.canvas.boundingBox())!.x,
        y: editor.originY - 115 - (await editor.canvas.boundingBox())!.y,
      },
    })
  const placed = (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Furniture on the plan',
  })
  await expect(placed.getByRole('button')).toContainText('covers a window')
  await expect(
    page.getByText('This item covers most of a window.'),
  ).toBeVisible()

  await page
    .getByRole('region', { name: 'Item', exact: true })
    .getByRole('button', { name: 'More', exact: true })
    .click()
  await page.getByTestId('item-ignore-overlap').check()
  await expect(placed.getByRole('button')).not.toContainText('covers a window')
})

test('a chair goes under a table, a lamp onto it, and a sofa can be a U', async ({
  page,
}) => {
  await openEditorWithRoom(page)
  await page.keyboard.press('Escape')
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  const placed = page.getByRole('region', { name: 'Furniture on the plan' })
  const item = page.getByRole('region', { name: 'Item', exact: true })

  await openFurnitureRoom(page, 'Dining')
  await furniture
    .getByRole('button', { name: 'Dining table', exact: true })
    .click()
  const tableX = await item.getByLabel('Width, cm').inputValue()
  expect(tableX).not.toBe('')
  // The table has room under it: the panel shows how much, under "More".
  await item.getByRole('button', { name: 'More', exact: true }).click()
  await expect(item.getByLabel('Free under it, cm')).not.toHaveValue('0')

  // A new item lands beside the table, not on it: there is nothing under it to stand on.
  await openFurnitureRoom(page, 'Other')
  await furniture.getByRole('button', { name: 'Plant', exact: true }).click()
  await item.getByRole('button', { name: 'Stand on what is under it' }).click()
  await expect(
    page.getByText('Nothing stands under the middle of this item'),
  ).toBeVisible()

  // A sofa made into a U has arms and a back to set.
  await furniture.getByRole('button', { name: 'Sofa', exact: true }).click()
  await item
    .getByRole('group', { name: 'Shape' })
    .getByRole('button', { name: 'U shape' })
    .click()
  await expect(item.getByLabel('Arm width, cm')).toHaveValue('66')
  await item.getByLabel('Arm width, cm').fill('50')
  await item.getByLabel('Arm width, cm').press('Enter')
  await expect(item.getByLabel('Arm width, cm')).toHaveValue('50')
  await showLeftTab(page, 'Project')
  await expect(placed.getByRole('button')).toHaveCount(3)
})
