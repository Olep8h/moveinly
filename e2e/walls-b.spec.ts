import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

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

const rooms = async (page: Page) =>
  (await showLeftTab(page, 'Project'))
    .getByRole('region', { name: 'Rooms' })
    .getByRole('button')

test('a wall drawn from wall to wall divides the room, and the rooms can be joined again', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  await expect(await rooms(page)).toHaveCount(1)

  // From a little inside the top wall to a little short of the bottom one, two metres from the
  // left: both ends are pulled onto the walls they almost reach.
  await page.getByRole('button', { name: 'Wall', exact: true }).click()
  await page.mouse.move(editor.originX - 100, editor.originY - 193)
  await page.mouse.down()
  await page.mouse.move(editor.originX - 100, editor.originY + 194, {
    steps: 6,
  })
  await page.mouse.up()

  await expect(await rooms(page)).toHaveCount(2)
  await expect(
    page.getByText('The wall divided the room in two.'),
  ).toBeVisible()
  // 6 x 4 m less the partition (10 cm): 3.95 x 4 and 1.95 x 4.
  await expect((await rooms(page)).nth(0)).toContainText('15.80 m²')
  await expect((await rooms(page)).nth(1)).toContainText('7.80 m²')

  // One undo: one room again, with the wall as a partition that can divide it later.
  await page.keyboard.press('ControlOrMeta+z')
  await expect(await rooms(page)).toHaveCount(1)
  await expect((await rooms(page)).nth(0)).toContainText('24.00 m²')
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(await rooms(page)).toHaveCount(2)

  // Join the new room back with its neighbour.
  await (await rooms(page)).nth(1).click()
  const panel = page.getByRole('region', { name: 'Room', exact: true })
  await panel.getByRole('button', { name: 'Join with Room 1' }).click()
  await expect(await rooms(page)).toHaveCount(1)
  await expect((await rooms(page)).nth(0)).toContainText('24.00 m²')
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
  await expect((await rooms(page)).nth(0)).toContainText('11.80 m²')
  await expect((await rooms(page)).nth(1)).toContainText('11.80 m²')
  await page.keyboard.press('Escape')

  // Take hold of the shared wall and pull it one metre to the right.
  await page.mouse.move(editor.originX, editor.originY + 50)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 100, editor.originY + 60, { steps: 6 })
  await page.mouse.up()
  // The wall moves by a whole metre: the faces stay 5 cm either side of where the pointer is.
  const withArea = async (area: string) =>
    (await rooms(page)).filter({ hasText: area })
  await expect(await withArea('15.80 m²')).toHaveCount(1)
  await expect(await withArea('7.80 m²')).toHaveCount(1)

  // The whole drag is one step.
  await page.keyboard.press('ControlOrMeta+z')
  await expect(await withArea('11.80 m²')).toHaveCount(2)

  // A click on the shared wall selects a room and moves nothing, also with a shaky hand.
  await page.mouse.move(editor.originX, editor.originY + 50)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 2, editor.originY + 51)
  await page.mouse.up()
  await expect(
    page.getByRole('region', { name: 'Room', exact: true }),
  ).toBeVisible()
  await expect(await withArea('11.80 m²')).toHaveCount(2)
  // Nothing was changed: what was undone can still be redone.
  await expect(page.getByRole('button', { name: 'Redo' })).toBeEnabled()

  // From the keyboard: the dimension of the shared wall, then the arrow across it.
  await (await rooms(page)).nth(0).click()
  const walls = page.getByRole('button', { name: /^Wall \d, 400 cm/ })
  await expect(walls).toHaveCount(2)
  // One of the two 4 m walls is the outer one: moving it changes only this room.
  // Either way an arrow across the wall changes the room, and the opposite arrow puts it back.
  await walls.first().focus()
  await page.keyboard.press('Shift+ArrowRight')
  await expect(await withArea('11.80 m²')).not.toHaveCount(2)
  await page.keyboard.press('Shift+ArrowLeft')
  await expect(await withArea('11.80 m²')).toHaveCount(2)
  // An arrow along the wall does nothing.
  await page.keyboard.press('Shift+ArrowDown')
  await expect(await withArea('11.80 m²')).toHaveCount(2)
})

test('a wall started on the outer edge of the room still divides it', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  await page.getByRole('button', { name: 'Wall', exact: true }).click()
  // From the outer edge of the top wall (15 px above its inner face) into the middle of the bottom one.
  await page.mouse.move(editor.originX - 100, editor.originY - 215)
  await page.mouse.down()
  await page.mouse.move(editor.originX - 100, editor.originY + 207, {
    steps: 6,
  })
  await page.mouse.up()
  await expect(await rooms(page)).toHaveCount(2)
  await expect(
    page.getByText('The wall divided the room in two.'),
  ).toBeVisible()
})

test('a wall that stops short says so, and divides the room when asked', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  await page.getByRole('button', { name: 'Wall', exact: true }).click()
  // Half a metre short of the bottom wall.
  await page.mouse.move(editor.originX - 100, editor.originY - 195)
  await page.mouse.down()
  await page.mouse.move(editor.originX - 100, editor.originY + 150, {
    steps: 6,
  })
  await page.mouse.up()

  await expect(await rooms(page)).toHaveCount(1)
  await expect(
    page.getByText(/The wall stops short of the room's walls/),
  ).toBeVisible()
  const panel = page.getByRole('region', { name: 'Wall', exact: true })
  await panel
    .getByRole('button', {
      name: "Extend to the room's walls and divide the room",
    })
    .click()
  await expect(await rooms(page)).toHaveCount(2)
  await expect((await rooms(page)).nth(0)).toContainText('15.80 m²')

  // Undone, the wall is the partition that was drawn, half a metre short.
  await page.keyboard.press('ControlOrMeta+z')
  await expect(await rooms(page)).toHaveCount(1)
  await page.getByRole('application').focus()
  await page.keyboard.press('n')
  await page.keyboard.press('n')
  await expect(
    page
      .getByRole('region', { name: 'Wall', exact: true })
      .getByLabel('Length, cm'),
  ).toHaveValue('350')
})

test('says why a wall cannot divide a room, and offers nothing for a wall outside any room', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  // Five centimetres from the left wall: the part beside it would be a sliver.
  await page.getByRole('button', { name: 'Wall', exact: true }).click()
  await page.mouse.move(editor.originX - 295, editor.originY - 100)
  await page.mouse.down({ button: 'left' })
  await page.keyboard.down('Alt')
  await page.mouse.move(editor.originX - 295, editor.originY + 100, {
    steps: 6,
  })
  await page.mouse.up()
  await page.keyboard.up('Alt')
  const panel = page.getByRole('region', { name: 'Wall', exact: true })
  const divide = panel.getByTestId('wall-divide')
  await expect(divide).toHaveAttribute('aria-disabled', 'true')
  await expect(panel.getByText(/The room cannot be divided here/)).toBeVisible()
  // Playwright will not click what says it is disabled; a person can, and nothing happens.
  await divide.click({ force: true })
  await expect(await rooms(page)).toHaveCount(1)

  // A wall out in the open: dividing is not offered at all.
  await page.getByRole('button', { name: 'Wall', exact: true }).click()
  await page.mouse.move(editor.originX + 400, editor.originY - 100)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 400, editor.originY + 100, {
    steps: 6,
  })
  await page.mouse.up()
  await expect(panel.getByTestId('wall-divide')).toHaveCount(0)
})

test('shows that a wall of a room can be dragged: a cursor, a mark and a hint', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  await page.getByRole('button', { name: 'Select' }).click()
  await page.getByRole('application').focus()
  await page.keyboard.press('Escape')
  const hint = page.getByText(/Drag to move this wall/)
  await expect(hint).toBeHidden()

  // Over the right wall: it moves left and right.
  await page.mouse.move(editor.originX + 307, editor.originY)
  await expect(hint).toBeVisible()
  await expect(editor.canvas).toHaveClass(/cursor-ew-resize/)
  // Over the top wall: up and down.
  await page.mouse.move(editor.originX, editor.originY - 207)
  await expect(editor.canvas).toHaveClass(/cursor-ns-resize/)
  // On the floor there is nothing to say.
  await page.mouse.move(editor.originX, editor.originY)
  await expect(hint).toBeHidden()
  await expect(editor.canvas).toHaveClass(/cursor-default/)

  // The wall is taken hold of without selecting the room first: 6 m becomes 7 m.
  await page.mouse.move(editor.originX + 307, editor.originY)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 407, editor.originY, { steps: 6 })
  await page.mouse.up()
  await expect((await rooms(page)).nth(0)).toContainText('28.00 m²')
})
