// "From the size of your flat" (first users' feedback, stage 3): the area from the contract makes
// the flat's box, the box is divided with walls, and its rooms get their names from the layout.
import { expect, test } from './fixtures'
import { leavePage } from './support/visit'
import type { Page } from '@playwright/test'

test.use({ account: 'signed-in' })

const guideOf = (page: Page) => page.getByTestId('divide-guide')

async function fillSize(page: Page, area: string, layout = '1 bedroom') {
  await page.getByRole('textbox', { name: 'Area' }).fill(area)
  await page.getByLabel('Layout').selectOption(layout)
}

test('from "New project" to the outline, one undo step', async ({
  page,
  trackedEvents,
}) => {
  await page.goto('/projects')
  await page.getByRole('button', { name: 'New project' }).first().click()
  await expect(page).toHaveURL(/\/projects\/new$/)
  // The feature of the picture is off here: two ways, the size first.
  await expect(
    page.getByRole('main').getByRole('heading', { level: 2 }),
  ).toHaveText(['From the size of your flat', 'Draw it yourself'])
  await page.getByLabel('Project name').fill('Karlín')
  await page.getByRole('link', { name: 'Enter the size' }).click()
  await expect(page).toHaveURL(/\/projects\/new\?start=size$/)
  await expect(
    page.getByRole('heading', { name: 'The size of your flat' }),
  ).toBeFocused()
  await expect(page).toHaveTitle('The size of your flat · moveinly')

  // Without an area: said at the field, which gets the focus.
  await page.getByRole('button', { name: 'Continue to the plan' }).click()
  await expect(page.getByRole('alert')).toHaveText(
    'Enter the area in m², from 15 to 300.',
  )
  await expect(page.getByRole('textbox', { name: 'Area' })).toBeFocused()

  await fillSize(page, '54')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByTestId('flat-preview')).toContainText('8.49 m')
  // The shape changes, the area stays.
  const shape = page.getByRole('slider', {
    name: 'Narrower or wider, the area stays',
  })
  await shape.focus()
  await page.keyboard.press('End')
  await expect(page.getByTestId('flat-preview')).toContainText('14.6 m')
  await expect(page.getByTestId('flat-preview')).toContainText('54.0')
  await page.getByLabel('Width, if you know it').fill('9')
  await page.keyboard.press('Enter')

  await expect(page).toHaveURL(/\/projects\/(?!new)[^/]+$/)
  await expect(page.getByTestId('action-toast')).toContainText(
    'The outline of your flat is on the plan.',
  )
  await expect(page.getByRole('textbox', { name: 'Project name' })).toHaveValue(
    'Karlín',
  )
  await expect(guideOf(page)).toBeVisible()
  await leavePage(page)
  await expect
    .poll(() => trackedEvents)
    .toEqual(
      expect.arrayContaining([
        'start_template',
        'template_created',
        'project_created',
      ]),
    )
  // One step back: an empty plan, with the ways to start over it again.
  await page
    .getByTestId('action-toast')
    .getByRole('button', { name: 'Undo' })
    .click()
  await expect(guideOf(page)).toHaveCount(0)
  await expect(
    page.getByRole('link', { name: 'Start from the size of your flat' }),
  ).toBeVisible()
})

test('the outline is divided from the keyboard and its rooms get their names', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/projects/new?start=size')
  await fillSize(page, '54')
  await page.getByRole('button', { name: 'Continue to the plan' }).click()
  const guide = guideOf(page)
  await expect(guide).toContainText('Draw a wall from one side to the other.')
  // Nothing is selected: the names wait.
  const hall = guide.getByRole('button', { name: 'Hall' })
  await expect(hall).toHaveAttribute('aria-disabled', 'true')

  // The wall tool is in hand already: drawn from side to side, the wall divides the flat.
  // A wall a little short of the other side: the panel carries it there and divides.
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await canvas.focus()
  await page.keyboard.press('Enter')
  await expect(guide).toContainText('This wall does not reach both sides yet.')
  await guide.getByRole('button', { name: 'Extend and divide' }).click()
  await expect(guide).toContainText('Which room is')
  await hall.click()
  await expect(
    guide.getByRole('button', { name: 'Hall (on the plan)' }),
  ).toBeVisible()
  await expect(page.getByTestId('room-name')).toHaveValue('Hall')

  // A reload keeps the panel; "Done" takes it away, and it stays away.
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  await page.reload()
  await expect(
    guide.getByRole('button', { name: 'Hall (on the plan)' }),
  ).toBeVisible()
  await guide.getByRole('button', { name: 'Done' }).click()
  await expect(guide).toHaveCount(0)
  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(guide).toHaveCount(0)
})

test('an empty project is filled, not joined by a second one', async ({
  page,
}) => {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  const address = page.url()
  await page
    .getByRole('link', { name: 'Start from the size of your flat' })
    .click()
  await fillSize(page, '70,5')
  await page.getByRole('button', { name: 'Continue to the plan' }).click()
  await expect(guideOf(page)).toBeVisible()
  expect(page.url()).toBe(address)
})
