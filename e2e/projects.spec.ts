import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { makePlanPng } from './support/png'
import type { Page } from '@playwright/test'

/** Opens the editor (a first project is created) and draws a 4 x 3 m room around the plan origin. */
async function startProjectWithRoom(page: Page) {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  const originX = box.x + box.width / 2
  const originY = box.y + box.height / 2
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(originX - 200, originY - 150)
  await page.mouse.down()
  await page.mouse.move(originX + 200, originY + 150, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  return { canvas, originX, originY }
}

const rooms = (page: Page) => page.getByRole('region', { name: 'Rooms' })

test('keeps the plan across a reload, and comes back to it from the home page', async ({
  page,
}) => {
  await startProjectWithRoom(page)
  await page
    .getByRole('region', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Add: Sofa' })
    .click()
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  const url = page.url()

  await page.reload()
  await expect(rooms(page)).toContainText('12.00 m²')
  await expect(
    page.getByRole('region', { name: 'Furniture on the plan' }),
  ).toContainText('Sofa')
  // A reload is a new session: there is nothing to undo.
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )

  await page.goto('/')
  await page.getByRole('link', { name: 'Start planning' }).click()
  await expect(page).toHaveURL(url)
  await expect(rooms(page)).toContainText('12.00 m²')
})

test('keeps the plan image across a reload', async ({ page }) => {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByTestId('underlay-file-input').setInputFiles({
    name: 'plan.png',
    mimeType: 'image/png',
    buffer: makePlanPng(400, 200),
  })
  const panel = page.getByRole('region', { name: 'Plan image' })
  await expect(panel.getByText('plan.png')).toBeVisible()
  await expect(page.getByTestId('save-status')).toHaveText('Saved')

  await page.reload()
  await expect(panel.getByText('plan.png')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Remove' })).toBeVisible()
})

test('renames a project in the editor and lists it with its plan', async ({
  page,
}) => {
  await startProjectWithRoom(page)
  const name = page.getByRole('textbox', { name: 'Project name' })
  await expect(name).toHaveValue('My apartment')
  await name.fill('Flat in Karlín')
  await name.press('Enter')

  await page.getByRole('link', { name: 'All projects' }).click()
  await expect(
    page.getByRole('heading', { name: 'Your projects' }),
  ).toBeVisible()
  const card = page.getByRole('article').filter({ hasText: 'Flat in Karlín' })
  await expect(card).toContainText('Rooms: 1')
  await expect(card).toContainText('12.00 m²')

  await card.getByRole('link', { name: 'Open Flat in Karlín' }).click()
  await expect(rooms(page)).toContainText('12.00 m²')
  await expect(name).toHaveValue('Flat in Karlín')
})

test('creates, renames, duplicates and deletes projects from the list', async ({
  page,
}) => {
  await page.goto('/projects')
  await expect(page.getByText('No projects yet')).toBeVisible()

  await page.getByRole('button', { name: 'New project' }).first().click()
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByRole('link', { name: 'All projects' }).click()

  const cards = page.getByRole('article')
  await expect(cards).toHaveCount(1)
  await page.getByRole('button', { name: 'Actions for My apartment' }).click()
  await page.getByRole('menuitem', { name: 'Rename' }).click()
  await page.getByRole('textbox', { name: 'Project name' }).fill('Studio')
  await page.keyboard.press('Enter')
  await expect(cards.first()).toContainText('Studio')

  await page.getByRole('button', { name: 'Actions for Studio' }).click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect(cards).toHaveCount(2)
  await expect(cards.first()).toContainText('Studio (copy)')

  // Deleting asks first; cancelling keeps the project.
  await page.getByRole('button', { name: 'Actions for Studio (copy)' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('Delete “Studio (copy)”?')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(cards).toHaveCount(2)

  await page.getByRole('button', { name: 'Actions for Studio (copy)' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(cards).toHaveCount(1)
  await expect(cards.first()).not.toContainText('(copy)')
})

test('exports a project to a file and imports it back', async ({ page }) => {
  await startProjectWithRoom(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export to file' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('my-apartment.moveinly.json')
  const text = await readFile(await file.path(), 'utf8')
  expect(JSON.parse(text)).toMatchObject({
    format: 'moveinly-project',
    name: 'My apartment',
  })

  await page.goto('/projects')
  await page.getByTestId('project-file-input').setInputFiles({
    name: 'holiday-house.moveinly.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text.replace('My apartment', 'Holiday house')),
  })
  // The imported project opens straight away, with its room.
  await expect(rooms(page)).toContainText('12.00 m²')
  await expect(page.getByRole('textbox', { name: 'Project name' })).toHaveValue(
    'Holiday house',
  )
  await page.getByRole('link', { name: 'All projects' }).click()
  await expect(page.getByRole('article')).toHaveCount(2)
})

test('explains why a file cannot be imported', async ({ page }) => {
  await page.goto('/projects')
  const input = page.getByTestId('project-file-input')
  await input.setInputFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello":"world"}'),
  })
  await expect(page.getByRole('alert')).toHaveText(
    'This is not a moveinly project file.',
  )
  await input.setInputFiles({
    name: 'future.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        format: 'moveinly-project',
        formatVersion: 1,
        name: 'Future',
        plan: { schemaVersion: 999 },
      }),
    ),
  })
  await expect(page.getByRole('alert')).toContainText('newer version')
  await expect(page.getByText('No projects yet')).toBeVisible()
})

test('says so when a project does not exist', async ({ page }) => {
  await page.goto('/projects/no-such-project')
  await expect(
    page.getByRole('heading', { name: 'Project not found' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'All projects' }).click()
  await expect(
    page.getByRole('heading', { name: 'Your projects' }),
  ).toBeVisible()
})
