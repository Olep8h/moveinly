import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

test('makes a balcony next to a room, with a railing and an open side', async ({
  page,
}) => {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  const ox = box.x + box.width / 2
  const oy = box.y + box.height / 2
  const drawRoom = async (from: [number, number], to: [number, number]) => {
    await page.getByRole('button', { name: 'Room', exact: true }).click()
    await page.mouse.move(ox + from[0], oy + from[1])
    await page.mouse.down()
    await page.mouse.move(ox + to[0], oy + to[1], { steps: 5 })
    await page.mouse.up()
  }

  // A 4 x 3 m room, and a 4 x 1.25 m space under it, one wall thickness away.
  await drawRoom([-200, -200], [200, 100])
  await drawRoom([-200, 115], [200, 235])

  const panel = page.getByRole('region', { name: 'Room', exact: true })
  const kind = panel.getByRole('group', { name: 'Type' })
  await kind.getByRole('button', { name: 'Balcony' }).click()
  await expect(
    page.getByText('In the panel, say what is on each side'),
  ).toBeVisible()

  // The side at the room is open by itself, the others have a railing.
  const firstSide = panel.getByRole('group', { name: /^Side 1, 400 cm/ })
  await expect(firstSide.getByRole('button', { name: 'Open' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const secondSide = panel.getByRole('group', { name: /^Side 2, 125 cm/ })
  await expect(
    secondSide.getByRole('button', { name: 'Railing' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await secondSide.getByRole('button', { name: 'Wall' }).click()
  await expect(
    secondSide.getByRole('button', { name: 'Wall' }),
  ).toHaveAttribute('aria-pressed', 'true')

  // The areas are told apart.
  const rooms = (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Rooms',
  })
  await expect(rooms).toContainText('Rooms12.00 m²')
  await expect(rooms).toContainText('Outdoor5.00 m²')

  // A door cannot go into a railing: clicking the balcony's outer side places nothing.
  await page.getByRole('button', { name: 'Door', exact: true }).click()
  await page.mouse.click(ox, oy + 243)
  await expect(page.getByRole('region', { name: 'Door' })).toBeHidden()
  await page.keyboard.press('Escape')

  // Back to a room: walls all round again, one total.
  await page.mouse.click(ox, oy + 175)
  await expect(panel).toBeVisible()
  await kind.getByRole('button', { name: 'Indoor room' }).click()
  await expect(panel.getByText('Sides')).toBeHidden()
  await expect(rooms).not.toContainText('Outdoor')
})
