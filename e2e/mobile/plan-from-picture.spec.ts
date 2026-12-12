import { expect, test } from '../fixtures'
import { approvedAccess } from '../support/planDrafts'
import { makePlanPng } from '../support/png'

// "Plan from a picture" on a phone (mobile audit, finding 18): the photo button beside "Choose a
// file", the step list in one row, the help for a finger, to the Check step.
test.use({ account: 'signed-in' })

test.beforeEach(({ planDrafts, aiAccess }) => {
  planDrafts.enabled = true
  aiAccess.access = approvedAccess()
})

test('a photo can be taken, and a picture is read to the Check step', async ({
  page,
}) => {
  await page.goto('/projects/new')
  const card = page.getByRole('region', { name: 'Start from your plan' })
  await expect(card).toBeVisible()
  // The camera opens at once: its own input asks for the back camera.
  await expect(card.getByRole('button', { name: 'Take a photo' })).toBeVisible()
  await expect(page.getByTestId('picture-camera-input')).toHaveAttribute(
    'capture',
    'environment',
  )
  await expect(
    card.getByRole('button', { name: 'Choose a file' }),
  ).toBeVisible()
  await expect(card.getByText('A picture or PDF of the plan')).toBeVisible()
  await expect(card.getByText('Drop a picture or PDF here')).toBeHidden()

  // The four steps stand in one row.
  const steps = page
    .getByRole('navigation', { name: 'Steps of reading a plan' })
    .getByRole('listitem')
  await expect(steps).toHaveCount(4)
  const tops = await steps.evaluateAll((items) =>
    items.map((item) => Math.round(item.getBoundingClientRect().top)),
  )
  expect(new Set(tops).size).toBe(1)

  // A photo goes through the same way as a chosen file.
  await page.getByTestId('picture-camera-input').setInputFiles({
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: makePlanPng(600, 400),
  })
  await expect(
    page.getByRole('heading', { name: 'Prepare the picture' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Crop' }).click()
  await expect(
    page.getByText('Drag the handles with a finger', { exact: false }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Read the plan' }).click()
  await expect(
    page.getByRole('heading', { name: 'Here is the draft' }),
  ).toBeVisible({ timeout: 20_000 })
  await expect(
    page.getByText('Drag with one finger to move the view', { exact: false }),
  ).toBeVisible()
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
})
