import { expect, test } from '../fixtures'
import { approvedAccess } from '../support/planDrafts'
import { makePlanPng } from '../support/png'

// Turning doors on the Check step with a finger: a target of 44 px at least, and doors side by side
// that do not take each other's taps.
test.use({ account: 'signed-in' })

test.beforeEach(({ planDrafts, aiAccess }) => {
  planDrafts.enabled = true
  planDrafts.outcome = 'plan-with-doors'
  aiAccess.access = approvedAccess()
})

test('a tap turns the nearest door', async ({ page }) => {
  await page.goto('/projects/new')
  await page.getByTestId('picture-file-input').setInputFiles({
    name: 'plan.png',
    mimeType: 'image/png',
    buffer: makePlanPng(600, 400),
  })
  await page.getByRole('button', { name: 'Read the plan' }).click()
  await expect(
    page.getByRole('heading', { name: 'Here is the draft' }),
  ).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Tap a door to turn it')).toBeVisible()

  const upper = page.getByTestId('draft-door').nth(0)
  const lower = page.getByTestId('draft-door').nth(1)
  await upper.scrollIntoViewIfNeeded()
  /** The gap of a door and its target, in pixels of the screen. */
  const measure = (door: typeof upper) =>
    door.evaluate((element) => {
      const gap = element.querySelector('line')?.getBoundingClientRect()
      const target = element.querySelector('path')?.getBoundingClientRect()
      if (!gap || !target) throw new Error('no door')
      return {
        x: gap.left + gap.width / 2,
        top: gap.top,
        bottom: gap.bottom,
        width: target.width,
        height: target.height,
      }
    })
  const [a, b] = [await measure(upper), await measure(lower)]
  for (const door of [a, b]) {
    expect(door.width).toBeGreaterThanOrEqual(43.5)
    expect(door.height).toBeGreaterThanOrEqual(43.5)
  }
  // Closer to each other than a finger's target: their areas meet.
  const gap = b.top - a.bottom
  expect(gap).toBeGreaterThan(0)
  expect(gap).toBeLessThan(22)

  const names = async () => [
    await upper.getAttribute('aria-label'),
    await lower.getAttribute('aria-label'),
  ]
  const before = await names()
  // Between the two, nearer to the lower one.
  await page.touchscreen.tap(a.x, b.top - gap * 0.2)
  await expect.poll(async () => (await names())[1]).not.toBe(before[1])
  const after = await names()
  expect(after[0]).toBe(before[0])
  await expect(page.getByText('Tap a door to turn it')).toBeHidden()
  // Between the two, nearer to the upper one.
  await page.touchscreen.tap(a.x, a.bottom + gap * 0.2)
  await expect.poll(async () => (await names())[0]).not.toBe(after[0])
  expect((await names())[1]).toBe(after[1])
  // 20 px beside the wall is still the door.
  const now = await names()
  await page.touchscreen.tap(a.x - 20, (a.top + a.bottom) / 2)
  await expect.poll(async () => (await names())[0]).not.toBe(now[0])
})
