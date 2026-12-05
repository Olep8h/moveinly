import { expect, test } from './fixtures'
import { WALK_FLAT } from './support/walkFlat'
import type { Page } from '@playwright/test'

// The walk through the flat in 3D, slice 1 (docs/superpowers/specs/2026-12-05-walkthrough-design.md).
test.use({ account: 'signed-in', accountProjects: [WALK_FLAT] })

// Headless Firefox on the GitHub runner gets no WebGL (see e2e/view3d.spec.ts).
test.skip(
  ({ browserName }) => browserName === 'firefox' && Boolean(process.env.CI),
  'no WebGL for headless Firefox on the CI runner',
)

async function openModel(page: Page) {
  await page.goto(`/projects/${WALK_FLAT.id}`)
  await expect(page.locator('canvas').first()).toBeVisible()
  await page
    .getByRole('group', { name: 'View' })
    .getByRole('button', { name: '3D' })
    .click()
  const model = page.getByRole('application', { name: '3D view of the plan' })
  await expect(model.locator('canvas')).toBeVisible()
  return model
}

const at = async (model: ReturnType<Page['locator']>) => ({
  x: Number(await model.getAttribute('data-walk-x')),
  y: Number(await model.getAttribute('data-walk-y')),
})

test('walks in at the entrance, steps, turns, goes through a door by a click, and leaves', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const model = await openModel(page)
  const controls = page.getByRole('group', { name: '3D view controls' })
  await controls.getByRole('button', { name: 'Walk' }).click()

  // Inside the entrance, looking in; the model's own buttons are away.
  await expect(model).toHaveAttribute('data-walk-room', 'Hall')
  expect(await at(model)).toEqual({ x: 1000, y: 600 })
  await expect(
    page.getByTestId('walk-status').filter({ hasText: 'In: Hall' }),
  ).toBeVisible()
  await expect(
    controls.getByRole('button', { name: 'Leave the walk' }),
  ).toBeVisible()
  await expect(controls.getByRole('button', { name: 'Turn left' })).toBeHidden()

  // Under reduced motion a key is one step of 50 cm (D steps to the right: here, left on the plan).
  await expect(model).toBeFocused()
  await page.keyboard.press('d')
  await expect(model).toHaveAttribute('data-walk-x', '500')
  expect((await at(model)).y).toBe(600)

  // Six turns of 15° to the left face the kitchen's door; from here the kitchen's floor shows
  // through it near the bottom of the view. A click there walks through the door, and the
  // kitchen's far wall stops the walk a body's radius before it.
  for (let turn = 0; turn < 6; turn++) await page.keyboard.press('ArrowLeft')
  const box = await model.boundingBox()
  if (!box) throw new Error('no model')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.93)
  await expect(model).toHaveAttribute('data-walk-room', 'Kitchen')
  await expect(page.getByTestId('walk-status')).toContainText('In: Kitchen')
  await expect(page.getByTestId('walk-status')).toContainText(
    'A wall is in the way',
  )
  const stopped = await at(model)
  expect(stopped.y).toBe(600)
  expect(Math.abs(stopped.x - 4900)).toBeLessThanOrEqual(20)

  // Looking around by dragging leaves the eye where it stands: a step into the wall, and one
  // along it, still go nowhere through it (review 2026-12-05: a drag moved the eye into the wall).
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(
    box.x + box.width / 2 + 200,
    box.y + box.height / 2 + 120,
    { steps: 8 },
  )
  await page.mouse.up()
  await model.focus()
  await page.keyboard.press('w')
  await expect(page.getByTestId('walk-status')).not.toContainText('in the way')
  expect((await at(model)).x).toBeLessThanOrEqual(4900 + 1)
  for (let i = 0; i < 3; i++) await page.keyboard.press('d')
  expect((await at(model)).x).toBeLessThanOrEqual(4900 + 1)

  // A held key's repeats take no steps under reduced motion.
  const before = await at(model)
  await model.dispatchEvent('keydown', {
    key: 'a',
    repeat: true,
    bubbles: true,
  })
  await model.dispatchEvent('keyup', { key: 'a', bubbles: true })
  expect(await at(model)).toEqual(before)

  // The room list goes back to the hall.
  await controls.getByLabel('Go to').selectOption({ label: 'Hall' })
  await expect(model).toHaveAttribute('data-walk-room', 'Hall')

  // The focus is back in the view, so the keys go on working: Escape leaves the walk.
  await expect(model).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(controls.getByRole('button', { name: 'Walk' })).toBeVisible()
  await expect(model).not.toHaveAttribute('data-walk-room', /./)

  // Back on the plan and in 3D again, the model is looked at from outside.
  await controls.getByRole('button', { name: 'Walk' }).click()
  await expect(model).toHaveAttribute('data-walk-room', 'Hall')
  await page
    .getByRole('group', { name: 'View' })
    .getByRole('button', { name: 'Plan' })
    .click()
  await page
    .getByRole('group', { name: 'View' })
    .getByRole('button', { name: '3D' })
    .click()
  await expect(controls.getByRole('button', { name: 'Walk' })).toBeVisible()
})

test('walking in glides, and held keys walk on', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const model = await openModel(page)
  const controls = page.getByRole('group', { name: '3D view controls' })
  await controls.getByRole('button', { name: 'Walk' }).click()
  await expect(model).toHaveAttribute('data-walk-room', 'Hall', {
    timeout: 15_000,
  })
  // Held W walks towards the hall's bottom wall and stops before it, still in the hall.
  await page.keyboard.down('w')
  await page.waitForTimeout(1500)
  await page.keyboard.up('w')
  await expect.poll(async () => (await at(model)).y).toBeGreaterThan(900)
  expect((await at(model)).y).toBeLessThanOrEqual(1250)
  await expect(model).toHaveAttribute('data-walk-room', 'Hall')
})
