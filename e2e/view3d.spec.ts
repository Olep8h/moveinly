import { expect, test } from './fixtures'
import { openFurnitureRoom, showLeftTab } from './support/editorPanels'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

// Headless Firefox on the GitHub runner gets no WebGL, so the 3D view cannot start there. Two
// attempts failed (2026-11-27: Firefox's webgl.force-enabled, then Mesa's software renderer).
// The 3D view is still checked in Chromium and WebKit; Firefox is checked by hand before a
// release (docs/plans/2026-11-24-phase-3b-roadmap.md, section F).
test.skip(
  ({ browserName }) => browserName === 'firefox' && Boolean(process.env.CI),
  'no WebGL for headless Firefox on the CI runner',
)

test('shows the plan as a 3D model and goes back to the plan', async ({
  page,
}) => {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  // The editor opens through a redirect: let it settle before switching views.
  await expect(page).toHaveURL(/\/projects\//)
  const view = page.getByRole('group', { name: 'View' })
  const model = page.getByRole('application', { name: '3D view of the plan' })

  // Nothing drawn yet: the model has nothing to show, and says so.
  await view.getByRole('button', { name: '3D' }).click()
  await expect(page.getByText('Nothing to show yet.')).toBeVisible()
  await view.getByRole('button', { name: 'Plan' }).click()

  // A room, a window and a sofa; then the model.
  await canvas.focus()
  await page.keyboard.press('r')
  await page.keyboard.press('Enter')
  await page.keyboard.press('o')
  await page.keyboard.press('Enter')
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Sofa', exact: true })
    .click()
  await page.keyboard.press('3')
  await expect(model).toBeVisible()
  await expect(model.locator('canvas')).toBeVisible()
  await expect(view.getByRole('button', { name: '3D' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  // The tools of the plan are away while the model is shown.
  await expect(page.getByRole('group', { name: 'Tools' })).toBeHidden()

  // The view is turned and zoomed with buttons and with the keyboard.
  const controls = page.getByRole('group', { name: '3D view controls' })
  await controls.getByRole('button', { name: 'Turn left' }).click()
  await controls.getByRole('button', { name: 'Zoom in' }).click()
  await controls.getByRole('button', { name: 'View from above' }).click()
  await controls.getByRole('button', { name: 'Reset the view' }).click()
  const lower = controls.getByRole('button', { name: 'Lower the walls' })
  await lower.click()
  await expect(lower).toHaveAttribute('aria-pressed', 'true')
  await model.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('+')

  // Back on the plan everything is as it was, with its history.
  await page.keyboard.press('2')
  await expect(canvas).toBeVisible()
  await expect(
    (await showLeftTab(page, 'Project')).getByRole('region', { name: 'Rooms' }),
  ).toContainText('12.00 m²')
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveAttribute(
    'aria-disabled',
    'false',
  )
})

test('switching views leaves nothing half done behind', async ({ page }) => {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(page).toHaveURL(/\/projects\//)
  await canvas.focus()
  await page.keyboard.press('r')
  await page.keyboard.press('Enter')

  // To the model with the key: the model has the keyboard, so its arrows work at once.
  await page.keyboard.press('3')
  const model = page.getByRole('application', { name: '3D view of the plan' })
  await expect(model).toBeFocused()
  await page.keyboard.press('ArrowRight')

  // Back with the mouse; the plan has the keyboard again.
  await page
    .getByRole('group', { name: 'View' })
    .getByRole('button', { name: 'Plan' })
    .click()
  await expect(canvas).toBeFocused()

  // Two things added after coming back are two steps to undo, not one.
  const furniture = await showLeftTab(page, 'Furniture')
  await openFurnitureRoom(page, 'Dining')
  await furniture.getByRole('button', { name: 'Chair', exact: true }).click()
  await furniture.getByRole('button', { name: 'Sofa', exact: true }).click()
  const placed = (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Furniture on the plan',
  })
  await expect(placed.getByRole('button')).toHaveCount(2)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(placed.getByRole('button')).toHaveCount(1)
})
