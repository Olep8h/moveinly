import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

/** Opens the editor and returns the screen position of the plan origin (the canvas centre). */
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

type Editor = Awaited<ReturnType<typeof openEditor>>

/** Draws a free wall with the Wall tool. Offsets are in pixels from the plan origin; 100 px is 1 m. */
async function drawWall(
  page: Page,
  editor: Editor,
  from: [number, number],
  to: [number, number],
) {
  await page.getByRole('button', { name: 'Wall', exact: true }).click()
  await page.mouse.move(editor.originX + from[0], editor.originY + from[1])
  await page.mouse.down()
  await page.mouse.move(editor.originX + to[0], editor.originY + to[1], {
    steps: 5,
  })
  await page.mouse.up()
}

test('draws a free wall by dragging and shows its sizes', async ({ page }) => {
  const editor = await openEditor(page)
  await drawWall(page, editor, [-150, 0], [150, 0])

  const panel = page.getByRole('region', { name: 'Wall' })
  await expect(panel.getByLabel('Length, cm')).toHaveValue('300')
  await expect(panel.getByLabel('Thickness, cm')).toHaveValue('10')
  await expect(page.getByTestId('wall-length-button')).toHaveText('300 cm')
  // Drawing returns to the Select tool.
  await expect(
    page.getByRole('button', { name: 'Select', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
})

test('sets the length and thickness of a wall by typing', async ({ page }) => {
  const editor = await openEditor(page)
  await drawWall(page, editor, [-150, 0], [150, 0])
  const panel = page.getByRole('region', { name: 'Wall' })

  await panel.getByLabel('Thickness, cm').fill('15')
  await panel.getByLabel('Thickness, cm').press('Enter')
  await panel.getByLabel('Length, cm').fill('425,5')
  await panel.getByLabel('Length, cm').press('Enter')
  await expect(page.getByTestId('wall-length-button')).toHaveText('425.5 cm')
  await expect(panel.getByLabel('Thickness, cm')).toHaveValue('15')

  // A thickness that makes no sense is refused and explained.
  await panel.getByLabel('Thickness, cm').fill('500')
  await panel.getByLabel('Thickness, cm').press('Enter')
  await expect(panel.getByRole('alert')).toHaveText(
    'Enter a thickness from 2 cm to 100 cm.',
  )

  // The length can also be typed on the plan.
  await page.getByTestId('wall-length-button').click()
  await page.getByTestId('dimension-input').fill('200')
  await page.getByTestId('dimension-input').press('Enter')
  await expect(panel.getByLabel('Length, cm')).toHaveValue('200')
})

test('adds, moves and deletes a wall from the keyboard', async ({ page }) => {
  const editor = await openEditor(page)
  await editor.canvas.focus()
  await page.keyboard.press('w')
  await page.keyboard.press('Enter')

  const panel = page.getByRole('region', { name: 'Wall' })
  await expect(panel.getByLabel('Length, cm')).toHaveValue('300')

  // The handle of the second end: three steps of 10 cm to the right make the wall longer.
  const end = page.getByRole('button', { name: /Wall end 2/ })
  await end.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(panel.getByLabel('Length, cm')).toHaveValue('330')

  await editor.canvas.focus()
  await page.keyboard.press('Delete')
  await expect(panel).toBeHidden()
})

test('drags a wall and one of its ends', async ({ page }) => {
  const editor = await openEditor(page)
  await drawWall(page, editor, [-100, 0], [100, 0])
  const panel = page.getByRole('region', { name: 'Wall' })

  // Drag the second end one metre down and one metre left: the wall becomes a diagonal.
  await page.mouse.move(editor.originX + 100, editor.originY)
  await page.mouse.down()
  await page.mouse.move(editor.originX, editor.originY + 100, { steps: 5 })
  await page.mouse.up()
  await expect(panel.getByLabel('Length, cm')).toHaveValue('141.4')

  // Click empty space to deselect, then pick the wall again by its body.
  await page.mouse.click(editor.originX + 300, editor.originY - 200)
  await expect(panel).toBeHidden()
  await page.mouse.move(editor.originX - 50, editor.originY + 50)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 50, editor.originY + 150, { steps: 5 })
  await page.mouse.up()
  await expect(panel.getByLabel('Length, cm')).toHaveValue('141.4')
  await expect(page.getByText('Drag the wall or its ends.')).toBeVisible()
})

test('a wall drawn nearly straight comes out straight', async ({ page }) => {
  const editor = await openEditor(page)
  // Zoom in twice: the grid gets finer than the wobble of the hand, so only lining up
  // with the start of the wall can make it straight.
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.getByRole('button', { name: 'Wall', exact: true }).click()
  await page.mouse.move(editor.originX - 150, editor.originY + 3)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 163, editor.originY + 6, { steps: 6 })
  await page.mouse.up()

  // Straight along X: its length is a whole number of grid steps, with no diagonal part.
  const length = await page
    .getByRole('region', { name: 'Wall' })
    .getByLabel('Length, cm')
    .inputValue()
  expect(Number.isInteger(Number(length) / 5)).toBe(true)
  await expect(page.getByTestId('wall-length-button')).toHaveText(
    `${length} cm`,
  )
})
