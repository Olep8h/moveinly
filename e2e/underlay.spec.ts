import { expect, test } from '@playwright/test'
import { makePlanPng } from './support/png'
import type { Page } from '@playwright/test'

interface Origin {
  x: number
  y: number
}

/** Opens the editor at 1280 x 720 and returns the screen position of the plan origin. 100 px is 1 m. */
async function openEditor(page: Page): Promise<Origin> {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  const box = await page
    .getByRole('application', { name: 'Floor plan canvas' })
    .boundingBox()
  if (!box) throw new Error('canvas has no size')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function addImage(page: Page, name = 'plan.png', mimeType = 'image/png') {
  await page.getByTestId('underlay-file-input').setInputFiles({
    name,
    mimeType,
    buffer: makePlanPng(400, 200),
  })
}

const panel = (page: Page) => page.getByRole('region', { name: 'Plan image' })
const width = (page: Page) => page.getByTestId('underlay-width')

test('adds a plan image and fits it into the view', async ({ page }) => {
  await openEditor(page)
  await expect(
    panel(page).getByRole('button', { name: 'Add plan image' }),
  ).toBeVisible()

  await addImage(page)

  await expect(panel(page)).toContainText('plan.png')
  // The view is 12.8 m wide at the default zoom; the image takes 80% of it.
  await expect(width(page)).toHaveText('Width on plan: 10.24 m')
  await expect(page.getByText('Next: choose Set scale')).toBeVisible()
  await expect(
    page.getByRole('switch', { name: 'Lock position' }),
  ).not.toBeChecked()
})

test('sets the scale from a known length', async ({ page }) => {
  const origin = await openEditor(page)
  await addImage(page)

  await page.getByRole('button', { name: 'Set scale' }).click()
  await expect(page.getByText('Click both ends of a wall')).toBeVisible()
  // Mark a line 200 px long: 2 m at the current scale.
  await page.mouse.click(origin.x - 100, origin.y)
  await page.mouse.click(origin.x + 100, origin.y)

  const input = page.getByRole('textbox', {
    name: 'Real length in centimetres',
  })
  await expect(input).toBeFocused()
  await input.fill('nonsense')
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.getByRole('alert')).toHaveText(
    'Enter a length from 1 cm to 100 m.',
  )

  // It is really 4 m, so the image doubles in size.
  await input.fill('400')
  await input.press('Enter')
  await expect(width(page)).toHaveText('Width on plan: 20.48 m')
  await expect(input).toHaveCount(0)
  // Calibrating locks the image, ready for tracing.
  await expect(
    page.getByRole('switch', { name: 'Lock position' }),
  ).toBeChecked()
  await expect(page.getByRole('button', { name: 'Set scale' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
})

test('Escape in the length prompt restarts the measurement', async ({
  page,
}) => {
  const origin = await openEditor(page)
  await addImage(page)
  await page.getByRole('button', { name: 'Set scale' }).click()
  await page.mouse.click(origin.x - 100, origin.y)
  await page.mouse.click(origin.x + 100, origin.y)

  await page
    .getByRole('textbox', { name: 'Real length in centimetres' })
    .press('Escape')
  await expect(
    page.getByRole('textbox', { name: 'Real length in centimetres' }),
  ).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Set scale' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(width(page)).toHaveText('Width on plan: 10.24 m')
})

test('changes opacity, replaces and removes the image', async ({ page }) => {
  await openEditor(page)
  await addImage(page)

  await page.getByLabel('Opacity').fill('30')
  await expect(panel(page)).toContainText('30%')

  await addImage(page, 'second.png')
  await expect(panel(page)).toContainText('second.png')
  await expect(panel(page)).not.toContainText('plan.png')

  await page.getByRole('button', { name: 'Remove' }).click()
  await expect(
    panel(page).getByRole('button', { name: 'Add plan image' }),
  ).toBeVisible()
})

test('refuses a file that is not an image', async ({ page }) => {
  await openEditor(page)
  await page.getByTestId('underlay-file-input').setInputFiles({
    name: 'plan.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7'),
  })
  await expect(panel(page).getByRole('alert')).toHaveText(
    'This file type is not supported. Use PNG, JPG or WebP.',
  )

  // A broken image is refused too, and a good one clears the message.
  await page.getByTestId('underlay-file-input').setInputFiles({
    name: 'broken.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not a png'),
  })
  await expect(panel(page).getByRole('alert')).toHaveText(
    'The image could not be read.',
  )
  await addImage(page)
  await expect(panel(page).getByRole('alert')).toHaveCount(0)
})

test('rooms can be traced over the image', async ({ page }) => {
  const origin = await openEditor(page)
  await addImage(page)
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(origin.x - 200, origin.y - 100)
  await page.mouse.down()
  await page.mouse.move(origin.x + 200, origin.y + 100, { steps: 5 })
  await page.mouse.up()

  await expect(page.getByRole('region', { name: 'Rooms' })).toContainText(
    '8.00 m²',
  )
})
