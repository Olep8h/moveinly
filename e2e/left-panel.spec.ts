import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor needs one.
test.use({ account: 'signed-in' })

async function openEditor(page: Page) {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(page).toHaveURL(/\/projects\//)
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  return { originX: box.x + box.width / 2, originY: box.y + box.height / 2 }
}

async function drawRoom(page: Page) {
  const { originX, originY } = await openEditor(page)
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(originX - 200, originY - 150)
  await page.mouse.down()
  await page.mouse.move(originX + 200, originY + 150, { steps: 5 })
  await page.mouse.up()
}

async function addSofa(page: Page) {
  const furniture = await showLeftTab(page, 'Furniture')
  await furniture.getByRole('button', { name: 'Sofa', exact: true }).click()
  await expect(
    page.getByRole('region', { name: 'Item' }).getByLabel('Name'),
  ).toHaveValue('Sofa')
}

const tabList = (page: Page) =>
  page.getByRole('tablist', { name: 'Furniture or project' })
const selectionPanel = (page: Page) =>
  page.getByRole('complementary', { name: 'Selection' })

test('the left panel has Furniture and Project, and the lists live under Project', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await drawRoom(page)
  await expect(tabList(page).getByRole('tab')).toHaveCount(2)
  await expect(
    page.getByRole('tab', { name: 'Furniture', exact: true }),
  ).toHaveAttribute('aria-selected', 'true')
  await addSofa(page)
  await expect(page.getByRole('region', { name: 'Rooms' })).toBeHidden()

  const project = await showLeftTab(page, 'Project')
  await expect(project.getByRole('region', { name: 'Rooms' })).toBeVisible()
  await expect(
    project.getByRole('region', { name: 'Furniture on the plan' }),
  ).toBeVisible()
  await expect(
    project.getByRole('region', { name: 'Plan image' }),
  ).toBeVisible()
  await expect(project.getByTestId('structure-lock')).toBeVisible()

  const right = selectionPanel(page)
  await expect(right.getByRole('region', { name: 'Item' })).toBeVisible()
  for (const name of ['Rooms', 'Furniture on the plan', 'Plan image'])
    await expect(right.getByRole('region', { name })).toHaveCount(0)
})

test('arrows move between the tabs, and the tab is remembered for the visit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  const furniture = page.getByRole('tab', { name: 'Furniture', exact: true })
  const project = page.getByRole('tab', { name: 'Project', exact: true })
  await furniture.focus()
  await page.keyboard.press('ArrowRight')
  await expect(project).toBeFocused()
  await expect(project).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Home')
  await expect(furniture).toBeFocused()
  await expect(furniture).toHaveAttribute('aria-selected', 'true')

  await project.click()
  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(
    page.getByRole('tab', { name: 'Project', exact: true }),
  ).toHaveAttribute('aria-selected', 'true')
})

test('keeps the search across a switch', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  const search = page.getByRole('searchbox', { name: 'Search furniture' })
  await search.fill('sofa')
  await showLeftTab(page, 'Project')
  await expect(search).toBeHidden()
  await showLeftTab(page, 'Furniture')
  await expect(search).toHaveValue('sofa')
})

test('with nothing selected there is no right panel', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  await expect(selectionPanel(page)).toHaveCount(0)

  await page.setViewportSize({ width: 900, height: 800 })
  await expect(page.getByTestId('panel-show')).toHaveCount(0)
  const furniture = await showLeftTab(page, 'Furniture')
  await furniture.getByRole('button', { name: 'Sofa', exact: true }).click()
  await expect(page.getByTestId('panel-show')).toBeVisible()
})

test("the card's Delete leaves the keyboard on the plan", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  await addSofa(page)
  await addSofa(page)
  await selectionPanel(page)
    .getByRole('button', { name: 'Delete', exact: true })
    .click()
  await expect(selectionPanel(page)).toHaveCount(0)
  await page.keyboard.press('n')
  await expect(page.getByRole('region', { name: 'Item' })).toBeVisible()
})

test("below 1024 px the left panel's button says which tab it opens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 800 })
  await openEditor(page)
  const showFurniture = page.getByRole('button', { name: 'Show furniture' })
  await expect(showFurniture).toBeVisible()
  await showFurniture.click()
  await expect(
    page.getByRole('tab', { name: 'Furniture', exact: true }),
  ).toBeFocused()

  await page.getByRole('tab', { name: 'Project', exact: true }).click()
  await page.getByRole('button', { name: 'Hide project' }).click()
  const showProject = page.getByRole('button', { name: 'Show project' })
  await expect(showProject).toBeFocused()

  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(showProject).toBeVisible()
  await showProject.click()
  await expect(
    page.getByRole('tab', { name: 'Project', exact: true }),
  ).toHaveAttribute('aria-selected', 'true')
})

test('an empty plan says where the plan image is', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  const hint = page.getByRole('status').filter({ hasText: 'plan image' })
  await expect(hint).toHaveText(
    'Add a plan image under Project on the left or drop one on the plan, or choose Room to draw your first room.',
    { useInnerText: true },
  )
})

test('below 1024 px the empty plan names the button that is in sight', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 800 })
  await openEditor(page)
  const hint = page.getByRole('status').filter({ hasText: 'plan image' })
  await expect(
    page.getByRole('button', { name: 'Show furniture' }),
  ).toBeVisible()
  await expect(hint).toHaveText(
    'Open Show furniture on the left, then Project, to add a plan image, or drop one on the plan, or choose Room to draw your first room.',
    { useInnerText: true },
  )

  // Project picked and the panel folded again: the button says "Show project", and so does the hint.
  await page.getByRole('button', { name: 'Show furniture' }).click()
  await page.getByRole('tab', { name: 'Project', exact: true }).click()
  await expect(hint).toHaveText(
    'Add a plan image under Project on the left or drop one on the plan, or choose Room to draw your first room.',
    { useInnerText: true },
  )
  await page.getByRole('button', { name: 'Hide project' }).click()
  await expect(page.getByRole('button', { name: 'Show project' })).toBeVisible()
  await expect(hint).toHaveText(
    'Open Show project on the left to add a plan image, or drop one on the plan, or choose Room to draw your first room.',
    { useInnerText: true },
  )
})

test('the furniture list is under headings of level 2, as the lists under Project', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditor(page)
  const furniture = await showLeftTab(page, 'Furniture')
  await expect(
    furniture.getByRole('heading', { level: 2 }).first(),
  ).toBeVisible()
  await expect(furniture.getByRole('heading', { level: 3 })).toHaveCount(0)
})

/** Drops a file on the plan, as when it is dragged in from the desktop. */
async function dropFile(
  page: Page,
  name: string,
  mimeType: string,
  text: string,
) {
  const dataTransfer = await page.evaluateHandle(
    ([fileName, type, body]) => {
      const transfer = new DataTransfer()
      transfer.items.add(new File([body], fileName, { type }))
      return transfer
    },
    [name, mimeType, text] as const,
  )
  await page
    .getByRole('application', { name: 'Floor plan canvas' })
    .dispatchEvent('drop', { dataTransfer })
}

for (const width of [1280, 900]) {
  test(`at ${width} px, a file dropped on the plan opens Project, where its message is`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    await openEditor(page)
    // The panel starts on "Furniture" (and folded under 1024 px).
    await expect(page.getByRole('tab', { name: 'Project' })).toHaveCount(
      width >= 1024 ? 1 : 0,
    )
    await dropFile(page, 'plan.pdf', 'application/pdf', '%PDF-1.7')
    await expect(
      page.getByRole('tab', { name: 'Project', selected: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Plan image' }).getByRole('alert'),
    ).toHaveText('This file type is not supported. Use PNG, JPG or WebP.')
  })
}
