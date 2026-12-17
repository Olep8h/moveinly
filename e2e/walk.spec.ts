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

  // Inside the entrance, looking to the empty hall's farthest corner (owner, 2026-12-05); the
  // model's own buttons are away, and the view is as wide as a walk's (70°).
  await expect(model).toHaveAttribute('data-walk-room', 'Hall')
  expect(await at(model)).toEqual({ x: 1000, y: 600 })
  await expect(model).toHaveAttribute('data-walk-heading', '42')
  await expect(model.locator('canvas')).toHaveAttribute('data-fov', '70')
  await expect(
    page.getByTestId('walk-status').filter({ hasText: 'In: Hall' }),
  ).toBeVisible()
  await expect(
    controls.getByRole('button', { name: 'Leave the walk' }),
  ).toBeVisible()
  await expect(controls.getByRole('button', { name: 'Turn left' })).toBeHidden()

  // Under reduced motion a key is one step: 10° of turn, or 25 cm. Four turns to the left face
  // the kitchen's door (2°); S steps back.
  await expect(model).toBeFocused()
  for (let turn = 0; turn < 4; turn++) await page.keyboard.press('ArrowLeft')
  await expect(model).toHaveAttribute('data-walk-heading', '2')
  await page.keyboard.press('s')
  await expect(model).toHaveAttribute('data-walk-x', '750')

  // A click on the kitchen's floor by its far wall (4.25 m ahead: 20.6° below level, so 0.768 of
  // the 70° view's height) walks there through the door; the wall stops the walk a body's radius
  // before it.
  const box = await model.boundingBox()
  if (!box) throw new Error('no model')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.768)
  await expect(model).toHaveAttribute('data-walk-room', 'Kitchen')
  await expect(page.getByTestId('walk-status')).toContainText('In: Kitchen')
  await expect(page.getByTestId('walk-status')).toContainText(
    'A wall is in the way',
  )
  const stopped = await at(model)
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

  // A held key's repeats come no faster than a step every 200 ms under reduced motion. The press
  // and its repeat are sent in one go inside the page, so they are well under 200 ms apart however
  // slow the runner is: one step (KEY_STEP, 250 mm) is taken, not two.
  const before = await at(model)
  await model.evaluate((element) => {
    const key = (type: string, repeat: boolean) =>
      element.dispatchEvent(
        new KeyboardEvent(type, { key: 'a', repeat, bubbles: true }),
      )
    key('keydown', false)
    key('keydown', true)
    key('keyup', false)
  })
  await expect.poll(() => at(model)).not.toEqual(before)
  const after = await at(model)
  const moved = Math.hypot(after.x - before.x, after.y - before.y)
  expect(moved).toBeGreaterThan(245)
  expect(moved).toBeLessThan(256)

  // The room list goes back to the hall, in through its door and looking at its farthest corner.
  await controls.getByLabel('Go to').selectOption({ label: 'Hall' })
  await expect(model).toHaveAttribute('data-walk-room', 'Hall')
  await expect(model).toHaveAttribute('data-walk-heading', '150')

  // The focus is back in the view, so the keys go on working: Escape leaves the walk.
  await expect(model).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(controls.getByRole('button', { name: 'Walk' })).toBeVisible()
  await expect(model).not.toHaveAttribute('data-walk-room', /./)
  await expect(model.locator('canvas')).toHaveAttribute('data-fov', '45')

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

test('walking in glides; a tap makes a step, a held key walks on; drags and swipes look around', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const model = await openModel(page)
  const canvas = model.locator('canvas')
  const controls = page.getByRole('group', { name: '3D view controls' })
  await controls.getByRole('button', { name: 'Walk' }).click()
  await expect(model).toHaveAttribute('data-walk-room', 'Hall', {
    timeout: 15_000,
  })
  // The view widens over the glide in.
  await expect(canvas).toHaveAttribute('data-fov', '70')
  await expect(model).toHaveAttribute('data-walk-heading', '42')

  // Quick taps still turn about 10° each (owner, 2026-12-05: a dozen taps used to turn a degree).
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft')
  await expect
    .poll(async () => Number(await model.getAttribute('data-walk-heading')))
    .toBeLessThanOrEqual(17)
  // ...and walk about 25 cm each: two taps of A take the walker to the hall's top wall.
  await page.keyboard.press('a')
  await page.keyboard.press('a')
  await expect.poll(async () => (await at(model)).y).toBeLessThanOrEqual(300)

  // Held S walks on, back along the top wall to the hall's left one, and stops before it. Where the
  // walker is, is told when the key goes up; in software drawing (CI) the first frames after a press
  // come late and one hold of 1.5 s ended 5-45 mm short, so S is held again until the wall is reached.
  const holdS = async (ms: number) => {
    await page.keyboard.down('s')
    await page.waitForTimeout(ms)
    await page.keyboard.up('s')
  }
  const { x: from } = await at(model)
  await holdS(1500)
  // One hold is a walk, not a step of 25 cm.
  await expect.poll(async () => (await at(model)).x).toBeLessThan(from - 500)
  await expect(async () => {
    await holdS(400)
    expect((await at(model)).x).toBeLessThanOrEqual(300)
  }).toPass({ timeout: 15_000 })
  // Held on, it still stands before the wall.
  await holdS(400)
  expect((await at(model)).x).toBeGreaterThanOrEqual(249)
  await expect(model).toHaveAttribute('data-walk-room', 'Hall')

  // Every drag looks around, not only the first.
  const box = await model.boundingBox()
  if (!box) throw new Error('no model')
  for (let drag = 0; drag < 3; drag++) {
    const before = await model.getAttribute('data-walk-heading')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 150, box.y + box.height / 2, {
      steps: 6,
    })
    await page.mouse.up()
    await expect(model).not.toHaveAttribute('data-walk-heading', before ?? '')
  }

  // Command down stops a held key: macOS sends no key-up for it while Command is held.
  // (The key's own key-up comes late here; until then it would keep turning.)
  await page.keyboard.down('ArrowLeft')
  await page.waitForTimeout(300)
  await page.keyboard.down('Meta')
  await page.keyboard.up('Meta')
  const stopped = await model.getAttribute('data-walk-heading')
  await page.waitForTimeout(600)
  await page.keyboard.up('ArrowLeft')
  await page.waitForTimeout(200)
  await expect(model).toHaveAttribute('data-walk-heading', stopped ?? '')

  // A sideways swipe (or a wheel) turns the head: 100 px, 25° to the right.
  const before = Number(await model.getAttribute('data-walk-heading'))
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.wheel(100, 0)
  await expect
    .poll(async () => Number(await model.getAttribute('data-walk-heading')))
    .toBe((before + 25) % 360)

  // The walk takes the swipe (a sideways one would go back a page); a pinch (ctrl + wheel) does not
  // turn the head.
  const taken = await model.evaluate((element) => {
    const swipe = new WheelEvent('wheel', {
      deltaX: 10,
      bubbles: true,
      cancelable: true,
    })
    element.dispatchEvent(swipe)
    return swipe.defaultPrevented
  })
  expect(taken).toBe(true)
  await page.waitForTimeout(300)
  const beforePinch = await model.getAttribute('data-walk-heading')
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, 100)
  await page.keyboard.up('Control')
  await page.waitForTimeout(300)
  await expect(model).toHaveAttribute('data-walk-heading', beforePinch ?? '')

  // Leaving narrows the view back to the model's.
  await page.keyboard.press('Escape')
  await expect(canvas).toHaveAttribute('data-fov', '45')
})
