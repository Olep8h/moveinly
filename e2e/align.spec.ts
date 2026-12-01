import { expect, test } from './fixtures'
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

/** A 4 x 3 m room around the middle of the canvas, with a sofa (220 x 95 cm) in it. */
async function roomWithSofa(page: Page) {
  const editor = await openEditor(page)
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(editor.originX - 200, editor.originY - 150)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 200, editor.originY + 150, {
    steps: 5,
  })
  await page.mouse.up()
  await page
    .getByRole('region', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Add: Sofa', exact: true })
    .click()
  const panel = page.getByRole('region', { name: 'Item' })
  await expect(panel.getByTestId('align-distance-left')).toBeVisible()
  return { ...editor, panel }
}

const distance = (page: Page, side: string) =>
  page.getByTestId(`align-distance-${side}`)

test('a sofa is centred, pushed to a wall and set at a distance without the pointer', async ({
  page,
}) => {
  const { canvas, panel } = await roomWithSofa(page)

  // Against the left wall, then back to the middle with one key.
  await panel.getByTestId('align-flush-left').click()
  await expect(distance(page, 'left')).toHaveValue('0')
  await expect(distance(page, 'right')).toHaveValue('180')
  await canvas.focus()
  await page.keyboard.press('x')
  await expect(distance(page, 'left')).toHaveValue('90')
  await expect(distance(page, 'right')).toHaveValue('90')
  await page.keyboard.press('y')
  await expect(distance(page, 'top')).toHaveValue('102.5')
  await expect(distance(page, 'bottom')).toHaveValue('102.5')
  // The same numbers are written on the plan beside the sofa.
  await expect(page.getByTestId('item-distance-left')).toHaveText('90')

  // An exact distance from a wall, typed.
  await distance(page, 'top').fill('30')
  await distance(page, 'top').press('Enter')
  await expect(distance(page, 'bottom')).toHaveValue('175')
  await distance(page, 'top').fill('-4')
  await distance(page, 'top').press('Enter')
  await expect(panel.getByText(/Type a distance in centimetres/)).toBeVisible()

  // One step back undoes the typed distance.
  await canvas.focus()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(distance(page, 'top')).toHaveValue('102.5')
})

test('an armchair is lined up with the sofa by choosing it', async ({
  page,
}) => {
  const { panel } = await roomWithSofa(page)
  await distance(page, 'left').fill('30')
  await distance(page, 'left').press('Enter')
  await expect(distance(page, 'right')).toHaveValue('150')

  await page
    .getByRole('region', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Add: Armchair', exact: true })
    .click()
  // Lining up with another piece is under "More".
  await panel.getByRole('button', { name: 'More', exact: true }).click()
  await expect(panel.getByTestId('align-with-item')).toBeVisible()
  await panel.getByTestId('align-with-item').selectOption({ label: 'Sofa' })
  await panel
    .getByTestId('align-with-mode')
    .selectOption({ label: 'Left sides' })
  await panel.getByTestId('align-with-apply').click()
  // The armchair's left side is now as far from the wall as the sofa's.
  await expect(distance(page, 'left')).toHaveValue('30')
})

test('a dragged sofa catches the middle of the room and shows the line', async ({
  page,
}) => {
  const { canvas, panel, originX, originY } = await roomWithSofa(page)
  await canvas.focus()
  await page.keyboard.press('x')
  await page.keyboard.press('y')
  await panel.getByTestId('align-flush-left').click()
  await expect(distance(page, 'left')).toHaveValue('0')
  await expect(page.getByTestId('align-guide-x')).toHaveCount(0)

  // The sofa's middle is now 90 cm (90 px) left of the room's. Dragged almost back, it is caught.
  const grabX = originX - 90
  await page.mouse.move(grabX, originY)
  await page.mouse.down()
  await page.mouse.move(grabX + 86, originY, { steps: 8 })
  await expect(page.getByTestId('align-guide-x')).toBeVisible()
  await page.mouse.up()
  await expect(page.getByTestId('align-guide-x')).toHaveCount(0)
  await expect(distance(page, 'left')).toHaveValue('90')
  await expect(distance(page, 'right')).toHaveValue('90')
})
