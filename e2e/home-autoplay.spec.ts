import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

// The home page's steps playing by themselves (owner, 2026-12-16). How long each stands, and what
// holds it, is tested with fake timers in `src/features/home/autoplay`; here, that the page does it.

const stage = (page: Page) =>
  page.getByRole('region', { name: 'What this step looks like' })
const steps = (page: Page) =>
  page.getByRole('list', { name: 'Six steps' }).getByRole('button')
const pause = (page: Page) =>
  stage(page).getByRole('button', { name: 'Pause the steps' })
const play = (page: Page) =>
  stage(page).getByRole('button', { name: 'Play the steps' })

/** The page's clock goes on until the stage shows `text`. */
async function runUntil(page: Page, text: string) {
  await expect(async () => {
    await page.clock.runFor(500)
    await expect(stage(page)).toContainText(text, { timeout: 100 })
    // At once: waiting longer between tries would cost a real second per half a second of the page's.
  }).toPass({ intervals: [1] })
}

test.beforeEach(async ({ page }) => {
  await page.clock.install()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(pause(page)).toBeVisible()
  // From here the page's time goes on only when a test says so.
  await page.clock.pauseAt(new Date(Date.now() + 5000))
})

test('the steps go by one after the other, and the last one stays', async ({
  page,
}) => {
  for (let step = 1; step <= 6; step += 1) {
    await runUntil(page, `Step ${step} of 6`)
    await expect(steps(page).nth(step - 1)).toHaveAttribute(
      'aria-current',
      'step',
    )
  }
  await page.clock.runFor(60_000)
  await expect(stage(page)).toContainText('Step 6 of 6')
  await expect(pause(page)).toHaveCount(0)
  await expect(
    stage(page).getByRole('button', { name: 'Back to step 1' }),
  ).toBeVisible()
})

test('a click in the demo stops them for good, on the step it shows', async ({
  page,
}) => {
  await runUntil(page, 'Step 2 of 6')
  await stage(page).getByText('Step 2 of 6').click()
  await expect(pause(page)).toHaveCount(0)
  await expect(play(page)).toHaveCount(0)
  await page.clock.runFor(60_000)
  await expect(stage(page)).toContainText('Step 2 of 6')
  // From here on by hand, as before.
  await stage(page).getByRole('button', { name: 'Next step' }).click()
  await expect(stage(page)).toContainText('Step 3 of 6')
  await page.clock.runFor(60_000)
  await expect(stage(page)).toContainText('Step 3 of 6')
})

test('Pause holds the step and its own demo, Play goes on with both', async ({
  page,
}) => {
  await runUntil(page, 'Step 5 of 6')
  await page.clock.runFor(600)
  const link = stage(page).locator('svg text').first()
  await pause(page).click()
  await expect(play(page)).toBeVisible()
  const typed = await link.textContent()
  expect(typed).not.toContain('bonami.cz/p/sofa-lido')
  await page.clock.runFor(60_000)
  await expect(stage(page)).toContainText('Step 5 of 6')
  await expect(link).toHaveText(typed ?? '')
  await expect(page.locator('[data-step-bar="filling"]')).toHaveCSS(
    'animation-play-state',
    'paused',
  )
  await play(page).click()
  await page.clock.runFor(2500)
  await expect(link).toHaveText('bonami.cz/p/sofa-lido')
  await runUntil(page, 'Step 6 of 6')
})

test('the keyboard reaching the steps stops them, and the focus is never lost', async ({
  page,
}) => {
  await runUntil(page, 'Step 1 of 6')
  // Pressed while it holds the focus, the button goes when the show ends: the next one has it.
  await pause(page).focus()
  await page.keyboard.press('Enter')
  await expect(play(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(pause(page)).toBeFocused()
  await runUntil(page, 'Step 6 of 6')
  await page.clock.runFor(10_000)
  await expect(
    stage(page).getByRole('button', { name: 'Back to step 1' }),
  ).toBeFocused()

  await page.reload()
  await runUntil(page, 'Step 1 of 6')
  await steps(page).first().focus()
  await expect(pause(page)).toHaveCount(0)
  await page.clock.runFor(60_000)
  await expect(stage(page)).toContainText('Step 1 of 6')
})

test("step 1 shows the quiz's photos, not empty tiles", async ({ page }) => {
  await runUntil(page, 'Step 1 of 6')
  const photos = stage(page).locator('svg image')
  await expect(photos).toHaveCount(4)
  for (const href of await photos.evaluateAll((all) =>
    all.map((photo) => photo.getAttribute('href') ?? ''),
  )) {
    const answer = await page.request.get(href)
    expect(answer.headers()['content-type'], href).toBe('image/webp')
  }
})
