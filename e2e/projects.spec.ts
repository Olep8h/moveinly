import { readFile } from 'node:fs/promises'
import { expect, test } from './fixtures'
import { chooseExport } from './support/planPdf'
import { showLeftTab } from './support/editorPanels'
import { makePlanPng } from './support/png'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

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

const rooms = async (page: Page) =>
  (await showLeftTab(page, 'Project')).getByRole('region', { name: 'Rooms' })

test('keeps the plan across a reload, and comes back to it from the home page', async ({
  page,
}) => {
  await startProjectWithRoom(page)
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Sofa', exact: true })
    .click()
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  const url = page.url()

  await page.reload()
  await expect(await rooms(page)).toContainText('12.00 m²')
  await expect(
    (await showLeftTab(page, 'Project')).getByRole('region', {
      name: 'Furniture on the plan',
    }),
  ).toContainText('Sofa')
  // A reload is a new session: there is nothing to undo.
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )

  await page.goto('/')
  // A click that lands while the page is still starting up can be lost: try until it takes.
  await expect(async () => {
    await page.getByRole('link', { name: 'Open my projects' }).click()
    await expect(page).toHaveURL(/\/projects$/, { timeout: 2000 })
  }).toPass()
  await page.getByRole('article').getByRole('link').first().click()
  await expect(page).toHaveURL(url)
  await expect(await rooms(page)).toContainText('12.00 m²')
})

test('keeps the plan image across a reload', async ({ page }) => {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByTestId('underlay-file-input').setInputFiles({
    name: 'plan.png',
    mimeType: 'image/png',
    buffer: makePlanPng(400, 200),
  })
  const panel = (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Plan image',
  })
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
  await expect(await rooms(page)).toContainText('12.00 m²')
  await expect(name).toHaveValue('Flat in Karlín')
})

test('creates, renames, duplicates and deletes projects from the list', async ({
  page,
}) => {
  await page.goto('/projects')
  await expect(
    page.getByRole('button', { name: 'Create your first project' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'New project' }).first().click()
  await page.getByRole('button', { name: 'Open the empty plan' }).click()
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByRole('link', { name: 'All projects' }).click()

  const cards = page.getByRole('article')
  await expect(cards).toHaveCount(1)
  await page.getByRole('button', { name: 'Actions for My apartment' }).click()
  await page.getByRole('menuitem', { name: 'Rename' }).click()
  // The field takes the focus (the closing menu must not take it back to its button).
  const nameField = page.getByRole('textbox', { name: 'Project name' })
  await expect(nameField).toBeFocused()
  await nameField.fill('Studio')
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
  await chooseExport(page, 'Export to file')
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
  await expect(await rooms(page)).toContainText('12.00 m²')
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

  // A file with something impossible in it is imported without that thing, and says so.
  await input.setInputFiles({
    name: 'odd.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        schemaVersion: 3,
        units: 'mm',
        ceilingHeight: 2600,
        wallThickness: 150,
        rooms: [],
        walls: [
          { id: 'w', a: { x: 0, y: 0 }, b: { x: 0, y: 0 }, thickness: 100 },
        ],
        structures: [],
        openings: [],
        items: [],
      }),
    ),
  })
  await expect(
    page.getByText(/could not be on a plan and were left out: 1/),
  ).toBeVisible()
  await page.goto('/projects')
  await expect(page.getByRole('article')).toHaveCount(1)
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

test('does not lose a change made just before the page is reloaded', async ({
  page,
}) => {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await canvas.focus()
  // The browser asks before leaving with unsaved changes: say yes, as a user in a hurry would.
  page.on('dialog', (dialog) => void dialog.accept())
  // A room and a rename, then a reload at once, without waiting for "Saved".
  await page.keyboard.press('r')
  await page.keyboard.press('Enter')
  const name = page.getByRole('textbox', { name: 'Project name' })
  await name.fill('Quick flat')
  await name.press('Enter')
  await page.reload()

  await expect(await rooms(page)).toContainText('12.00 m²')
  await expect(name).toHaveValue('Quick flat')
})

test('warns when the same project is open in two tabs', async ({
  page,
  context,
}) => {
  await startProjectWithRoom(page)
  const second = await context.newPage()
  await second.goto(page.url())
  await expect(
    second.getByText('This project is also open in another tab.'),
  ).toBeVisible()
  await expect(
    page.getByText('This project is also open in another tab.'),
  ).toBeHidden()
})

test('goes to a project that can be opened when the latest one is damaged', async ({
  page,
}) => {
  await startProjectWithRoom(page)
  const good = page.url()
  // Something outside the app wrote a newer, broken project into the browser database.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('moveinly')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const transaction = open.result.transaction(
            ['projects', 'sync'],
            'readwrite',
          )
          // Ann's, as everything made while she is signed in.
          transaction.objectStore('sync').put({
            id: 'broken',
            ownerId: 'user-1',
            revision: null,
            syncedUpdatedAt: null,
            syncedName: null,
          })
          transaction.objectStore('projects').put({
            id: 'broken',
            name: 'Broken',
            createdAt: 1,
            updatedAt: Date.now() + 60_000,
            plan: { schemaVersion: 3, rooms: 'nonsense' },
          })
          transaction.oncomplete = () => resolve()
          transaction.onerror = () => reject(transaction.error)
        }
      }),
  )

  await page.goto('/editor')
  await expect(page).toHaveURL(good)
  // Let the redirect settle before going elsewhere.
  await expect(page.locator('canvas').first()).toBeVisible()

  await page.goto('/projects')
  const broken = page.getByRole('article').filter({ hasText: 'Broken' })
  await expect(broken).toContainText('is damaged and cannot be opened')
  await page.getByRole('button', { name: 'Actions for Broken' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: 'Download the stored data' }).click()
  expect((await download).suggestedFilename()).toBe('broken-raw.moveinly.json')
})

test('says what was removed from a plan that held something impossible, and saves the repair', async ({
  page,
}) => {
  await page.goto('/projects')
  await expect(
    page.getByRole('button', { name: 'Create your first project' }),
  ).toBeVisible()
  // A project as another program might have written it: a door wider than the wall it is in.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('moveinly')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const transaction = open.result.transaction(
            ['projects', 'sync'],
            'readwrite',
          )
          // Ann's, as everything made while she is signed in.
          transaction.objectStore('sync').put({
            id: 'odd',
            ownerId: 'user-1',
            revision: null,
            syncedUpdatedAt: null,
            syncedName: null,
          })
          transaction.objectStore('projects').put({
            id: 'odd',
            name: 'Odd plan',
            createdAt: 1,
            updatedAt: 1,
            plan: {
              schemaVersion: 3,
              units: 'mm',
              ceilingHeight: 2600,
              wallThickness: 150,
              rooms: [
                {
                  id: 'room',
                  name: 'Room',
                  kind: 'room',
                  points: [
                    { id: 'a', x: 0, y: 0 },
                    { id: 'b', x: 4000, y: 0 },
                    { id: 'c', x: 4000, y: 3000 },
                    { id: 'd', x: 0, y: 3000 },
                  ],
                },
              ],
              walls: [],
              structures: [],
              openings: [
                {
                  id: 'door',
                  type: 'door',
                  host: { kind: 'roomEdge', roomId: 'room', pointId: 'a' },
                  offset: 0,
                  width: 9000,
                  height: 2000,
                  sillHeight: 0,
                  hinge: 'start',
                  swing: 'right',
                },
              ],
              items: [],
            },
          })
          transaction.oncomplete = () => resolve()
          transaction.onerror = () => reject(transaction.error)
        }
      }),
  )

  await page.goto('/projects/odd')
  const notice = page.getByText(/could not be where they were.*removed: 1/)
  await expect(notice).toBeVisible()
  await expect(await rooms(page)).toContainText('12.00 m²')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')

  // The repaired plan is what is stored now: the next visit has nothing to say.
  await page.reload()
  await expect(await rooms(page)).toContainText('12.00 m²')
  await expect(notice).toBeHidden()
})

test('exports a project together with its plan image and imports both back', async ({
  page,
}) => {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByTestId('underlay-file-input').setInputFiles({
    name: 'developer-plan.png',
    mimeType: 'image/png',
    buffer: makePlanPng(400, 200),
  })
  const image = (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Plan image',
  })
  await image.getByLabel('Width on plan, m').fill('8')
  await image.getByLabel('Width on plan, m').press('Enter')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')

  const download = page.waitForEvent('download')
  await chooseExport(page, 'Export to file')
  const text = await readFile(await (await download).path(), 'utf8')
  expect(JSON.parse(text).image).toMatchObject({
    name: 'developer-plan.png',
    type: 'image/png',
  })

  await page.goto('/projects')
  await page.getByTestId('project-file-input').setInputFiles({
    name: 'copy.moveinly.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  })
  // The copy opens with the image, at the scale that was set.
  await expect(image.getByText('developer-plan.png')).toBeVisible()
  await expect(image.getByLabel('Width on plan, m')).toHaveValue('8')
  await page.getByRole('link', { name: 'All projects' }).click()
  await expect(page.getByRole('article')).toHaveCount(2)
})
