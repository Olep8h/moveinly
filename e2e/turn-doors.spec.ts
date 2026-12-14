import { expect, test } from './fixtures'
import { approvedAccess } from './support/planDrafts'
import { makePlanPng } from './support/png'
import type { Page } from '@playwright/test'

// Doors turned on the Check step of "Plan from a picture": two side by side, the second with a
// direction that could not be read.
test.use({ account: 'signed-in' })

test.beforeEach(({ planDrafts, aiAccess }) => {
  planDrafts.enabled = true
  planDrafts.outcome = 'plan-with-doors'
  aiAccess.access = approvedAccess()
})

async function readToCheck(page: Page) {
  await page.goto('/projects/new')
  await page.getByTestId('picture-file-input').setInputFiles({
    name: 'plan.png',
    mimeType: 'image/png',
    buffer: makePlanPng(600, 400),
  })
  await page.getByRole('button', { name: 'Read the plan' }).click()
  await expect(
    page.getByRole('heading', { name: 'Here is the draft' }),
  ).toBeVisible({ timeout: 15_000 })
}
const doors = (page: Page) => page.getByTestId('draft-door')
const saying = (into: string, end: string) =>
  `Turn the door Living room – Bedroom. Opens into ${into}, hinges ${end}.`
const hint = (page: Page) => page.getByText('Click a door to turn it')
const notRead = (page: Page) =>
  page.getByText(/^Doors whose opening direction could not be read/)

/** The doors of the one project in this browser, as the editor saved them. */
const savedDoors = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open('moveinly')
        open.onerror = () => reject(new Error('no database'))
        open.onsuccess = () => {
          const all = open.result
            .transaction('projects')
            .objectStore('projects')
            .getAll()
          all.onsuccess = () => {
            open.result.close()
            const plans = all.result as Array<{
              plan: {
                openings: Array<{ type: string; hinge: string; swing: string }>
              }
            }>
            resolve(
              plans.flatMap(({ plan }) =>
                plan.openings
                  .filter((o) => o.type === 'door')
                  .map((o) => `${o.hinge} ${o.swing}`),
              ),
            )
          }
        }
      }),
  )

/** The turns kept beside the pictures of readings. */
const keptTurns = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<unknown[]>((resolve, reject) => {
        const open = indexedDB.open('moveinly')
        open.onerror = () => reject(new Error('no database'))
        open.onsuccess = () => {
          const all = open.result
            .transaction('planPictures')
            .objectStore('planPictures')
            .getAll()
          all.onsuccess = () => {
            open.result.close()
            resolve(
              (all.result as Array<{ turns?: unknown }>).map((r) => r.turns),
            )
          }
        }
      }),
  )

test('a click turns a door through its four ways, the hinges first', async ({
  page,
}) => {
  await readToCheck(page)
  await expect(hint(page)).toBeVisible()
  await expect(notRead(page)).toContainText('1')
  const [first, second] = [doors(page).nth(0), doors(page).nth(1)]
  await expect(first).toHaveAccessibleName(saying('Bedroom', 'at the top'))
  await expect(first).not.toHaveAttribute('data-unsure')
  await expect(second).toHaveAttribute('data-unsure', 'true')
  const untouched = (await second.getAttribute('aria-label')) ?? ''

  // Always the same place: the leaf moves away from under the pointer, the door does not.
  const box = await first.boundingBox()
  if (!box) throw new Error('no door')
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  for (const [into, end] of [
    ['Bedroom', 'at the bottom'],
    ['Living room', 'at the bottom'],
    ['Living room', 'at the top'],
    ['Bedroom', 'at the top'],
  ]) {
    await page.mouse.click(at.x, at.y)
    await expect(first).toHaveAccessibleName(saying(into, end))
    await expect(
      page.getByRole('status').filter({ hasText: `Opens into ${into}` }),
    ).toHaveText(`Opens into ${into}, hinges ${end}.`)
    await expect(hint(page)).toHaveCount(0)
  }
  await expect(second).toHaveAccessibleName(untouched)

  // The one that was not read: marked until it is turned, and then the warning goes.
  await second.click()
  await expect(second).not.toHaveAttribute('data-unsure')
  await expect(second).not.toHaveAccessibleName(untouched)
  await expect(notRead(page)).toHaveCount(0)
})

test('a drag that starts on a door moves the view and turns nothing', async ({
  page,
}) => {
  await readToCheck(page)
  const door = doors(page).first()
  const preview = page.getByTestId('draft-preview')
  const framed = await preview.getAttribute('viewBox')
  const box = await door.boundingBox()
  if (!box) throw new Error('no door')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2, {
    steps: 5,
  })
  await page.mouse.up()
  await expect(preview).not.toHaveAttribute('viewBox', framed ?? '')
  await expect(door).toHaveAccessibleName(saying('Bedroom', 'at the top'))
  await expect(hint(page)).toBeVisible()
})

test('with the keyboard: Enter and Space turn the focused door, the view stays', async ({
  page,
}) => {
  await readToCheck(page)
  const preview = page.getByTestId('draft-preview')
  const framed = await preview.getAttribute('viewBox')
  await preview.focus()
  await page.keyboard.press('Tab')
  const door = doors(page).first()
  await expect(door).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(door).toHaveAccessibleName(saying('Bedroom', 'at the bottom'))
  await page.keyboard.press('Space')
  await expect(door).toHaveAccessibleName(
    saying('Living room', 'at the bottom'),
  )
  await expect(door).toBeFocused()
  await expect(preview).toHaveAttribute('viewBox', framed ?? '')
})

test('the picture alone has no doors to turn', async ({ page }) => {
  await readToCheck(page)
  await page.getByText('Picture', { exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Picture' })).toBeChecked()
  await expect(doors(page)).toHaveCount(0)
  await expect(hint(page)).toHaveCount(0)
})

test('the turns outlive a reload and go into the project', async ({ page }) => {
  await readToCheck(page)
  const door = doors(page).first()
  await door.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  const turned = saying('Living room', 'at the bottom')
  await expect(door).toHaveAccessibleName(turned)
  await expect.poll(() => keptTurns(page)).toEqual([{ 0: 2 }])
  await page.reload()
  await expect(door).toHaveAccessibleName(turned, { timeout: 15_000 })
  await expect(hint(page)).toHaveCount(0)

  await page.getByRole('button', { name: 'Use this draft' }).click()
  await expect(page.getByText(/^Draft added: rooms 2, doors 2/)).toBeVisible()
  // Both are in the living room's right wall, which runs down: the first (read as "start left") has
  // its hinges and its side turned, the second is left at the usual way, into the room.
  await expect
    .poll(() => savedDoors(page))
    .toEqual(['end right', 'start right'])
})

test('without a scale, a click still marks the length; doors turn after it is set', async ({
  page,
  planDrafts,
}) => {
  planDrafts.outcome = 'plan-without-scale'
  await page.goto('/projects/new')
  await page.getByTestId('picture-file-input').setInputFiles({
    name: 'plan.png',
    mimeType: 'image/png',
    buffer: makePlanPng(600, 400),
  })
  await page.getByRole('button', { name: 'Read the plan' }).click()
  const scale = page.getByRole('region', { name: 'Set the scale' })
  await expect(scale).toBeVisible({ timeout: 15_000 })
  await expect(doors(page)).toHaveCount(1)
  await expect(
    page.getByRole('button', { name: /^Turn the door/ }),
  ).toHaveCount(0)
  await expect(hint(page)).toHaveCount(0)
  await scale
    .getByRole('button', { name: 'Place a line to move with the keyboard' })
    .click()
  await scale.getByLabel('Real length in centimetres').fill('300')
  await scale.getByRole('button', { name: 'Apply' }).click()
  await expect(scale).toHaveCount(0)
  await expect(hint(page)).toBeVisible()
  const door = page.getByRole('button', { name: /^Turn the door/ })
  await door.click()
  await expect(door).toHaveAccessibleName(saying('Bedroom', 'at the bottom'))
})
