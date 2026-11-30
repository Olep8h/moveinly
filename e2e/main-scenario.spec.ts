import { expect, test } from './fixtures'
import { makePlanPng } from './support/png'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

/**
 * The scenario the product exists for: someone with the developer's floor plan of a new flat
 * traces it, puts in a door, a window and furniture, and finds everything there the next day.
 */
test('plans a flat from the developer plan and finds it saved', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  // A click made while the page is still starting up can be lost: try until the editor opens.
  await expect(async () => {
    await page.getByRole('link', { name: 'Start planning' }).click()
    await expect(page).toHaveURL(/\/(editor|projects\/)/, { timeout: 2000 })
  }).toPass()
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  const ox = box.x + box.width / 2
  const oy = box.y + box.height / 2
  const drag = async (from: [number, number], to: [number, number]) => {
    await page.mouse.move(ox + from[0], oy + from[1])
    await page.mouse.down()
    await page.mouse.move(ox + to[0], oy + to[1], { steps: 6 })
    await page.mouse.up()
  }

  // 1. Name the project.
  const name = page.getByRole('textbox', { name: 'Project name' })
  await name.fill('Flat 12, Holešovice')
  await name.press('Enter')

  // 2. The plan from the developer, with its real width typed in.
  await page.getByTestId('underlay-file-input').setInputFiles({
    name: 'developer-plan.png',
    mimeType: 'image/png',
    buffer: makePlanPng(600, 400),
  })
  const image = page.getByRole('region', { name: 'Plan image' })
  await image.getByLabel('Width on plan, m').fill('9')
  await image.getByLabel('Width on plan, m').press('Enter')
  await expect(
    image.getByRole('switch', { name: 'Lock position' }),
  ).toBeChecked()

  // 3. Trace two rooms, one wall thickness apart, and name the first one.
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await drag([-300, -150], [50, 150])
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await drag([65, -150], [300, 50])
  const rooms = page.getByRole('region', { name: 'Rooms' })
  await expect(rooms.getByRole('button')).toHaveCount(2)
  await rooms.getByRole('button', { name: /Room 1/ }).click()
  const roomPanel = page.getByRole('region', { name: 'Room', exact: true })
  await roomPanel.getByLabel('Name').fill('Living room')
  await roomPanel.getByLabel('Name').press('Enter')
  await expect(rooms).toContainText('Living room')
  await expect(rooms).toContainText('10.50 m²')

  // 4. A door between the rooms, a window to the outside.
  await page.getByRole('button', { name: 'Door', exact: true }).click()
  await page.mouse.click(ox + 57, oy - 50)
  await expect(page.getByRole('region', { name: 'Door' })).toBeVisible()
  await page.getByRole('button', { name: 'Window', exact: true }).click()
  await page.mouse.click(ox - 120, oy - 157)
  await expect(page.getByRole('region', { name: 'Window' })).toBeVisible()

  // 5. Furniture: found by search, then dragged in from the catalogue.
  const furniture = page.getByRole('region', { name: 'Furniture', exact: true })
  await furniture.getByRole('searchbox').fill('sofa')
  await furniture
    .getByRole('button', { name: 'Add: Sofa', exact: true })
    .click()
  await furniture.getByRole('searchbox').fill('bed')
  await furniture
    .getByRole('button', { name: 'Add: Double bed', exact: true })
    .dragTo(canvas, {
      targetPosition: { x: ox + 120 - box.x, y: oy - 50 - box.y },
    })
  const placed = page.getByRole('region', { name: 'Furniture on the plan' })
  await expect(placed.getByRole('button')).toHaveCount(2)
  // Dropped across the wall between the rooms: the plan says so.
  await expect(
    placed.getByRole('button', { name: /Double bed/ }),
  ).toContainText('overlaps')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(placed.getByRole('button')).toHaveCount(1)

  // 6. Everything is saved without asking, and still there after a reload.
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  await page.reload()
  await expect(name).toHaveValue('Flat 12, Holešovice')
  await expect(rooms).toContainText('Living room')
  await expect(placed).toContainText('Sofa')
  await expect(image.getByText('developer-plan.png')).toBeVisible()

  // 7. And it is on the list of projects, with its size.
  await page.getByRole('link', { name: 'All projects' }).click()
  const card = page.getByRole('article')
  await expect(card).toContainText('Flat 12, Holešovice')
  await expect(card).toContainText('Rooms: 2')
  await expect(card).toContainText('Furniture: 1')
})
