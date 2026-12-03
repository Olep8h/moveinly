import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

interface Origin {
  x: number
  y: number
}

/**
 * Opens the editor with the left panel on "Project" and returns the screen position of the plan
 * origin (the canvas centre). 100 px is 1 m.
 */
async function openEditor(page: Page): Promise<Origin> {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await showLeftTab(page, 'Project')
  const box = await page
    .getByRole('application', { name: 'Floor plan canvas' })
    .boundingBox()
  if (!box) throw new Error('canvas has no size')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function clickAt(page: Page, origin: Origin, offset: [number, number]) {
  await page.mouse.click(origin.x + offset[0], origin.y + offset[1])
}

async function drawRect(
  page: Page,
  origin: Origin,
  from: [number, number],
  to: [number, number],
) {
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(origin.x + from[0], origin.y + from[1])
  await page.mouse.down()
  await page.mouse.move(origin.x + to[0], origin.y + to[1], { steps: 5 })
  await page.mouse.up()
}

const L_SHAPE: Array<[number, number]> = [
  [-200, -200],
  [200, -200],
  [200, 0],
  [0, 0],
  [0, 200],
  [-200, 200],
]

test('draws an L-shaped room corner by corner', async ({ page }) => {
  const origin = await openEditor(page)
  await page.getByRole('button', { name: 'Room by points' }).click()
  await expect(page.getByText('Click to place corners.')).toBeVisible()

  for (const corner of L_SHAPE) await clickAt(page, origin, corner)
  // Clicking the first corner closes the shape.
  await clickAt(page, origin, [-197, -203])

  const rooms = (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Rooms',
  })
  await expect(rooms).toContainText('Room 1')
  await expect(rooms).toContainText('12.00 m²')
  await expect(page.getByTestId('dimension-button')).toHaveText([
    '400 cm',
    '200 cm',
    '200 cm',
    '200 cm',
    '200 cm',
    '400 cm',
  ])
  await expect(page.getByTestId('corner-handle')).toHaveCount(6)
})

test('refuses a shape whose walls cross and steps back with the keyboard', async ({
  page,
}) => {
  const origin = await openEditor(page)
  await page.getByRole('button', { name: 'Room by points' }).click()

  // A bow tie.
  for (const corner of [
    [-200, -200],
    [200, 200],
    [200, -200],
    [-200, 200],
  ] as Array<[number, number]>) {
    await clickAt(page, origin, corner)
  }
  await page.keyboard.press('Enter')
  await expect(page.getByText('Walls cannot cross.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Rooms' })).toHaveCount(0)

  // Backspace removes the last corner; the remaining triangle is a valid room.
  await page.keyboard.press('Backspace')
  await expect(page.getByText('Click to place corners.')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Rooms' })).toContainText(
    '8.00 m²',
  )
})

test('Escape drops the draft, then leaves the tool', async ({ page }) => {
  const origin = await openEditor(page)
  const tool = page.getByRole('button', { name: 'Room by points' })
  await tool.click()
  await clickAt(page, origin, [-200, -200])
  await clickAt(page, origin, [200, -200])

  await page.keyboard.press('Escape')
  await expect(tool).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Rooms' })).toHaveCount(0)

  await page.keyboard.press('Escape')
  await expect(tool).toHaveAttribute('aria-pressed', 'false')
})

test('reshapes a room by adding and dragging corners', async ({ page }) => {
  const origin = await openEditor(page)
  await drawRect(page, origin, [-200, -150], [200, 150])
  const rooms = (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Rooms',
  })
  const corners = page.getByTestId('corner-handle')
  await expect(corners).toHaveCount(4)

  // Drag the bottom-right corner 1 m to the right: the room becomes a trapezoid.
  await page.mouse.move(origin.x + 200, origin.y + 150)
  await page.mouse.down()
  await page.mouse.move(origin.x + 300, origin.y + 150, { steps: 5 })
  await page.mouse.up()
  await expect(rooms).toContainText('13.50 m²')

  await page.getByRole('button', { name: 'Add a corner here' }).first().click()
  await expect(corners).toHaveCount(5)
  await expect(rooms).toContainText('13.50 m²')
})

test('moves and removes a corner with the keyboard', async ({ page }) => {
  const origin = await openEditor(page)
  await drawRect(page, origin, [-200, -150], [200, 150])
  const rooms = (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Rooms',
  })
  const corners = page.getByTestId('corner-handle')

  // The top-right corner goes 10 cm to the right: 12 m² plus a 0.1 × 3 m triangle.
  await corners.nth(1).focus()
  await page.keyboard.press('ArrowRight')
  await expect(rooms).toContainText('12.15 m²')

  // Removing it leaves a triangle; the room itself stays.
  await page.keyboard.press('Delete')
  await expect(corners).toHaveCount(3)
  await expect(rooms).toContainText('6.00 m²')

  // A room needs three corners.
  await corners.first().focus()
  await page.keyboard.press('Delete')
  await expect(corners).toHaveCount(3)
})

test('a new room snaps to the outer wall of its neighbour', async ({
  page,
}) => {
  const origin = await openEditor(page)
  // The first room ends at x = 0, so its wall (15 cm thick) ends at x = 15 cm.
  await drawRect(page, origin, [-200, -150], [0, 50])
  // Starting 2 px beside that wall snaps to it rather than to the 10 cm grid.
  await drawRect(page, origin, [17, -150], [220, 50])

  await expect(page.getByTestId('dimension-button').first()).toHaveText(
    '205 cm',
  )
})
