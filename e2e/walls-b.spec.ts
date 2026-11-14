import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** Opens the editor and draws a 6 x 4 m room around the plan origin (100 px is 1 m). */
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
  await page.mouse.move(originX - 300, originY - 200)
  await page.mouse.down()
  await page.mouse.move(originX + 300, originY + 200, { steps: 5 })
  await page.mouse.up()
  return { canvas, originX, originY }
}

const rooms = (page: Page) =>
  page.getByRole('region', { name: 'Rooms' }).getByRole('button')

test('a wall drawn from wall to wall divides the room, and the rooms can be joined again', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  await expect(rooms(page)).toHaveCount(1)

  // From a little inside the top wall to a little short of the bottom one, two metres from the
  // left: both ends are pulled onto the walls they almost reach.
  await page.getByRole('button', { name: 'Wall', exact: true }).click()
  await page.mouse.move(editor.originX - 100, editor.originY - 193)
  await page.mouse.down()
  await page.mouse.move(editor.originX - 100, editor.originY + 194, {
    steps: 6,
  })
  await page.mouse.up()

  await expect(rooms(page)).toHaveCount(2)
  await expect(
    page.getByText('The wall divided the room in two.'),
  ).toBeVisible()
  // 6 x 4 m less the partition (10 cm): 3.95 x 4 and 1.95 x 4.
  await expect(rooms(page).nth(0)).toContainText('15.80 m²')
  await expect(rooms(page).nth(1)).toContainText('7.80 m²')

  // One undo: one room again, with the wall as a partition that can divide it later.
  await page.keyboard.press('ControlOrMeta+z')
  await expect(rooms(page)).toHaveCount(1)
  await expect(rooms(page).nth(0)).toContainText('24.00 m²')
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(rooms(page)).toHaveCount(2)

  // Join the new room back with its neighbour.
  await rooms(page).nth(1).click()
  const panel = page.getByRole('region', { name: 'Room', exact: true })
  await panel.getByRole('button', { name: 'Join with Room 1' }).click()
  await expect(rooms(page)).toHaveCount(1)
  await expect(rooms(page).nth(0)).toContainText('24.00 m²')
})

test('moves the wall two rooms share, with the pointer and with the keyboard', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  await page.getByRole('button', { name: 'Wall', exact: true }).click()
  await page.mouse.move(editor.originX, editor.originY - 200)
  await page.mouse.down()
  await page.mouse.move(editor.originX, editor.originY + 200, { steps: 6 })
  await page.mouse.up()
  // Two rooms of 2.95 x 4 m with a 10 cm wall between them.
  await expect(rooms(page).nth(0)).toContainText('11.80 m²')
  await expect(rooms(page).nth(1)).toContainText('11.80 m²')
  await page.keyboard.press('Escape')

  // Take hold of the shared wall and pull it one metre to the right.
  await page.mouse.move(editor.originX, editor.originY + 50)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 100, editor.originY + 60, { steps: 6 })
  await page.mouse.up()
  // The wall moves by a whole metre: the faces stay 5 cm either side of where the pointer is.
  const withArea = (area: string) => rooms(page).filter({ hasText: area })
  await expect(withArea('15.80 m²')).toHaveCount(1)
  await expect(withArea('7.80 m²')).toHaveCount(1)

  // The whole drag is one step.
  await page.keyboard.press('ControlOrMeta+z')
  await expect(withArea('11.80 m²')).toHaveCount(2)

  // A click on the shared wall selects a room and moves nothing, also with a shaky hand.
  await page.mouse.move(editor.originX, editor.originY + 50)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 2, editor.originY + 51)
  await page.mouse.up()
  await expect(
    page.getByRole('region', { name: 'Room', exact: true }),
  ).toBeVisible()
  await expect(withArea('11.80 m²')).toHaveCount(2)
  // Nothing was changed: what was undone can still be redone.
  await expect(page.getByRole('button', { name: 'Redo' })).toBeEnabled()

  // From the keyboard: the dimension of the shared wall, then the arrow across it.
  await rooms(page).nth(0).click()
  const walls = page.getByRole('button', { name: /^Wall \d, 400 cm/ })
  await expect(walls).toHaveCount(2)
  // One of the two 4 m walls is the outer one: moving it changes only this room.
  // Either way an arrow across the wall changes the room, and the opposite arrow puts it back.
  await walls.first().focus()
  await page.keyboard.press('Shift+ArrowRight')
  await expect(withArea('11.80 m²')).not.toHaveCount(2)
  await page.keyboard.press('Shift+ArrowLeft')
  await expect(withArea('11.80 m²')).toHaveCount(2)
  // An arrow along the wall does nothing.
  await page.keyboard.press('Shift+ArrowDown')
  await expect(withArea('11.80 m²')).toHaveCount(2)
})
