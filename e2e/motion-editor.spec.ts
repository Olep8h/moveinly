import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

// Motion M3, the editor's moments (`docs/DESIGN.md`, "Motion"): A2, A3, A6, A8. The suite runs with
// reduced motion; a test turns it off where the movement is what it checks.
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

/** A 4 × 3 m room around the middle of the canvas (1 px = 1 cm at the start). */
async function drawRoom(page: Page, originX: number, originY: number) {
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(originX - 200, originY - 150)
  await page.mouse.down()
  await page.mouse.move(originX + 200, originY + 150, { steps: 5 })
  await page.mouse.up()
}

const furniture = (page: Page) =>
  page.getByRole('tabpanel', { name: 'Furniture', exact: true })

test.describe('3D (A2)', () => {
  // As in view3d.spec.ts: no WebGL for headless Firefox on the CI runner.
  test.skip(
    ({ browserName }) => browserName === 'firefox' && Boolean(process.env.CI),
    'no WebGL for headless Firefox on the CI runner',
  )

  test('back to the plan, the camera first swings to the plan’s view; under reduced motion at once', async ({
    page,
  }) => {
    const { canvas, originX, originY } = await openEditor(page)
    await drawRoom(page, originX, originY)
    const model = page.getByRole('application', { name: '3D view of the plan' })

    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await canvas.focus()
    await page.keyboard.press('3')
    await expect(model.locator('canvas')).toBeVisible()
    // The model is ready and its way in is over (before that there is no camera to swing back).
    await page.waitForTimeout(1200)
    await page.keyboard.press('2')
    // The model stays while the camera goes back (700 ms), then the plan is there.
    await expect(model).toBeVisible()
    await expect(canvas).toBeVisible({ timeout: 2000 })
    await expect(model).toBeHidden()

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.keyboard.press('3')
    await expect(model.locator('canvas')).toBeVisible()
    const started = Date.now()
    await page.keyboard.press('2')
    await expect(canvas).toBeVisible()
    expect(Date.now() - started).toBeLessThan(600)
  })
})

test('a dragged sofa that catches the wall shows a pulse on that side, never under reduced motion (A3)', async ({
  page,
}) => {
  const { canvas, originX, originY } = await openEditor(page)
  await drawRoom(page, originX, originY)
  await furniture(page)
    .getByRole('button', { name: 'Sofa', exact: true })
    .click()
  const panel = page.getByRole('region', { name: 'Item' })
  await canvas.focus()
  await page.keyboard.press('x')
  await page.keyboard.press('y')
  await panel.getByTestId('align-flush-left').click()
  const pulse = page.getByTestId('snap-pulse')

  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion })
    // The sofa's middle is 90 px left of the room's; away from the wall and back to it.
    const grabX = originX - 90
    await page.mouse.move(grabX, originY)
    await page.mouse.down()
    await page.mouse.move(grabX + 40, originY, { steps: 6 })
    await page.mouse.move(grabX + 1, originY, { steps: 6 })
    if (reducedMotion === 'no-preference') await expect(pulse).toBeVisible()
    else await expect(pulse).toBeHidden()
    await page.mouse.up()
    await expect(pulse).toHaveCount(0)
  }
})

test('empty places show their picture: the project, the shopping list, a search (A6)', async ({
  page,
}) => {
  await openEditor(page)
  await page.getByRole('tab', { name: 'Project' }).click()
  await expect(page.locator('[data-empty-picture="plan"]')).toBeVisible()
  await page.getByRole('tab', { name: 'Furniture' }).click()
  await page
    .getByRole('searchbox', { name: /Search/ })
    .first()
    .fill('zzzz')
  await expect(page.locator('[data-empty-picture="search"]')).toBeVisible()
  await page.getByTestId('shopping-open').click()
  await expect(
    page
      .getByRole('dialog', { name: 'Shopping list' })
      .locator('[data-empty-picture="list"]'),
  ).toBeVisible()
})

test('the first room’s area rises once, and the first product is noted under the list (A8)', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const { originX, originY } = await openEditor(page)
  const area = page.getByTestId('first-room-area')
  await drawRoom(page, originX, originY)
  await expect(area).toHaveText(/12[.,]00?\s?m²/)
  await expect(area).toHaveCount(0, { timeout: 4000 })
  // (A second room is no first success: firstSuccess.test.ts.)

  const note = page.getByRole('status').filter({
    hasText: 'Added to your shopping list',
  })
  const list = page.getByRole('dialog', { name: 'Shopping list' })
  const form = page.getByRole('dialog', { name: /product/i })
  for (const name of ['Lamp', 'Rug']) {
    // A click that lands while the canvas is still busy can be lost: try until the list opens.
    await expect(async () => {
      await page.getByTestId('shopping-open').click()
      await expect(list).toBeVisible({ timeout: 1000 })
    }).toPass()
    await list.getByTestId('shopping-add').click()
    await form.getByLabel('Name').fill(name)
    await form.getByTestId('product-submit').click()
    await expect(list.getByText(name)).toBeVisible()
    await page.keyboard.press('Escape')
    if (name === 'Lamp') {
      await expect(note).toBeVisible()
      await expect(note).toBeHidden({ timeout: 4000 })
    } else {
      await page.waitForTimeout(300)
      await expect(note).toBeHidden()
    }
  }
})
