import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import type { Locator, Page } from '@playwright/test'

test.use({ account: 'signed-in' })

async function openFurniture(page: Page): Promise<Locator> {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  return showLeftTab(page, 'Furniture')
}

const room = (furniture: Locator, name: string) =>
  furniture.getByRole('button', { name, exact: true })

const placed = async (page: Page) =>
  (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Furniture on the plan',
  })

test('the furniture list is by room: the living room open, the rest folded, remembered for the visit', async ({
  page,
}) => {
  const furniture = await openFurniture(page)
  await expect(room(furniture, 'Living room')).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  for (const name of ['Bedroom', 'Kitchen', 'Dining', 'Lighting', 'Other'])
    await expect(room(furniture, name)).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  // Each heading has the room's icon and says how many pieces it holds.
  await expect(room(furniture, 'Bedroom')).toHaveAccessibleDescription(
    /^Kinds: \d+$/,
  )
  await expect(room(furniture, 'Bedroom').locator('svg').first()).toBeVisible()
  await expect(
    furniture.getByRole('button', { name: 'Sofa', exact: true }),
  ).toBeVisible()
  await expect(
    furniture.getByRole('button', { name: 'Double bed', exact: true }),
  ).toBeHidden()

  // Collapse and expand by the heading.
  await room(furniture, 'Living room').click()
  await expect(room(furniture, 'Living room')).toHaveAttribute(
    'aria-expanded',
    'false',
  )
  await expect(
    furniture.getByRole('button', { name: 'Sofa', exact: true }),
  ).toBeHidden()
  await room(furniture, 'Bedroom').click()
  await expect(
    furniture.getByRole('button', { name: 'Double bed', exact: true }),
  ).toBeVisible()

  // The keyboard: Enter and Space toggle a room.
  await room(furniture, 'Kitchen').focus()
  await page.keyboard.press('Enter')
  await expect(room(furniture, 'Kitchen')).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await page.keyboard.press('Space')
  await expect(room(furniture, 'Kitchen')).toHaveAttribute(
    'aria-expanded',
    'false',
  )

  // Remembered with the tab: a reload keeps the rooms as they were.
  await page.reload()
  await expect(room(furniture, 'Bedroom')).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await expect(room(furniture, 'Living room')).toHaveAttribute(
    'aria-expanded',
    'false',
  )
})

test('a search opens every room with a match and hides the rest; clearing it gives the rooms back', async ({
  page,
}) => {
  const furniture = await openFurniture(page)
  const search = furniture.getByRole('searchbox', { name: 'Search furniture' })
  await search.fill('lamp')
  await expect(room(furniture, 'Lighting')).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await expect(
    furniture.getByRole('button', { name: 'Floor lamp', exact: true }),
  ).toBeVisible()
  await expect(room(furniture, 'Bedroom')).toHaveCount(0)
  await expect(room(furniture, 'Living room')).toHaveCount(0)

  await search.fill('')
  await expect(room(furniture, 'Living room')).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await expect(room(furniture, 'Lighting')).toHaveAttribute(
    'aria-expanded',
    'false',
  )
})

test('adds a piece from an open room by a click, and from a room just opened by dragging', async ({
  page,
}) => {
  const furniture = await openFurniture(page)
  await furniture.getByRole('button', { name: 'Sofa', exact: true }).click()
  await expect(
    (await placed(page)).getByRole('button', { name: /^Sofa/ }),
  ).toHaveCount(1)

  const list = await showLeftTab(page, 'Furniture')
  await room(list, 'Dining').click()
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await list.getByRole('button', { name: 'Chair', exact: true }).dragTo(canvas)
  await expect(
    (await placed(page)).getByRole('button', { name: /^Chair/ }),
  ).toHaveCount(1)
})
