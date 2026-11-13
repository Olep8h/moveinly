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
  const furniture = page.getByRole('region', { name: 'Furniture', exact: true })
  await furniture
    .getByRole('button', { name: 'Add: Chair' })
    .dragTo(editor.canvas, {
      targetPosition: await (async () => {
        const box = await editor.canvas.boundingBox()
        if (!box) throw new Error('canvas has no size')
        return { x: editor.originX + 110 - box.x, y: editor.originY - box.y }
      })(),
    })
  await expect(
    page.getByRole('region', { name: 'Furniture on the plan' }),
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
