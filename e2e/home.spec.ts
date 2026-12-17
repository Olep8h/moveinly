import { expect, test } from './fixtures'
import { comesAlive } from './support/visit'
import type { Page } from '@playwright/test'

test('home page renders in English by default', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Plan your new home before you move in',
  )
})

test('home page renders in Czech under /cs', async ({ page }) => {
  await page.goto('/cs')
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Naplánujte si nový domov ještě před nastěhováním',
  )
})

test('locale switcher navigates between locales', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Čeština' }).click()
  await expect(page).toHaveURL(/\/cs\/?$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
  await page.getByRole('link', { name: 'English' }).click()
  await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/?$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('home page leads to the style quiz', async ({ page }) => {
  await page.goto('/')
  const link = page.getByRole('link', { name: 'Start with your style' })
  await expect(link).toBeVisible()
  expect(await link.getAttribute('href')).toBe('/style')
})

test('home page leads to the style quiz in Czech', async ({ page }) => {
  await page.goto('/cs')
  const link = page.getByRole('link', { name: 'Začněte svým stylem' })
  await expect(link).toBeVisible()
  expect(await link.getAttribute('href')).toBe('/cs/style')
})

const steps = (page: Page) =>
  page.getByRole('list', { name: 'Six steps' }).getByRole('button')
const stage = (page: Page) =>
  page.getByRole('region', { name: 'What this step looks like' })

test('the six steps are buttons, and a click shows that step', async ({
  page,
}) => {
  await page.goto('/')
  await comesAlive(page)
  await expect(steps(page)).toHaveText([
    /Your style/,
    /An account/,
    /The plan of your flat/,
    /Furniture, to size/,
    /A real product/,
    /The catalogue/,
  ])
  // It opens on the overview (H1): no step is marked as the one shown.
  await expect(current(page)).toHaveCount(0)
  await expect(stage(page).getByRole('img')).toHaveAccessibleName(
    /^The plan of a flat drawing itself/,
  )

  const catalogue = steps(page).filter({ hasText: 'The catalogue' })
  // A click that lands while the page is still starting up can be lost: try until it takes.
  await expect(async () => {
    await catalogue.click()
    await expect(catalogue).toHaveAttribute('aria-current', 'step', {
      timeout: 1000,
    })
  }).toPass()
  await expect(catalogue).toContainText(
    'Products that fit the place, in your style.',
  )
  await expect(steps(page).first()).not.toHaveAttribute('aria-current')
  await expect(stage(page).getByRole('img')).toHaveAccessibleName(
    /Catalogue products that fit the place/,
  )
})

const current = (page: Page) =>
  page.getByRole('list', { name: 'Six steps' }).locator('[aria-current="step"]')
const nextButton = (page: Page) =>
  stage(page).getByRole('button', { name: 'Next step' })

/** A pick that takes: the page has started up in the browser (a click before that can be lost). */
async function pickStep(page: Page, index: number) {
  const button = steps(page).nth(index)
  await expect(async () => {
    await button.click()
    await expect(button).toHaveAttribute('aria-current', 'step', {
      timeout: 1000,
    })
  }).toPass()
}

test('under reduced motion the steps never move on by themselves', async ({
  page,
}) => {
  await page.clock.install()
  await page.goto('/')
  await expect(stage(page)).toContainText('Six steps, at a glance')
  await page.clock.runFor(60_000)
  await expect(stage(page)).toContainText('Six steps, at a glance')
  await expect(current(page)).toHaveCount(0)
})

test('"Start with step 1" leaves the overview, "Next step" goes on one step, and from the last back to the first', async ({
  page,
}) => {
  await page.goto('/')
  await comesAlive(page)
  await expect(stage(page)).toContainText('Six steps, at a glance')
  const start = stage(page).getByRole('button', { name: 'Start with step 1' })
  await expect(async () => {
    await start.click()
    await expect(steps(page).first()).toHaveAttribute('aria-current', 'step', {
      timeout: 1000,
    })
  }).toPass()
  await expect(stage(page)).toContainText('Step 1 of 6')
  await expect(async () => {
    await nextButton(page).click()
    await expect(steps(page).nth(1)).toHaveAttribute('aria-current', 'step', {
      timeout: 1000,
    })
  }).toPass()
  await expect(stage(page)).toContainText('Step 2 of 6')
  await pickStep(page, 5)
  await expect(stage(page)).toContainText('Step 6 of 6')
  const again = stage(page).getByRole('button', { name: 'Back to step 1' })
  await again.click()
  await expect(steps(page).first()).toHaveAttribute('aria-current', 'step')
})

test('the arrow keys on the steps pick the step before or after, Home and End the ends', async ({
  page,
}) => {
  await page.goto('/')
  await comesAlive(page)
  await pickStep(page, 0)
  // Reached with Tab: a click does not focus a button in WebKit on macOS.
  await steps(page).first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(steps(page).nth(1)).toHaveAttribute('aria-current', 'step')
  await expect(steps(page).nth(1)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(steps(page).nth(2)).toHaveAttribute('aria-current', 'step')
  await page.keyboard.press('ArrowUp')
  await expect(steps(page).nth(1)).toHaveAttribute('aria-current', 'step')
  await page.keyboard.press('End')
  await expect(steps(page).nth(5)).toHaveAttribute('aria-current', 'step')
  await expect(steps(page).nth(5)).toBeFocused()
  await page.keyboard.press('Home')
  await expect(steps(page).first()).toHaveAttribute('aria-current', 'step')
})

test('a step plays its picture once, in under 5 s, and never under reduced motion', async ({
  page,
}) => {
  const animations = () =>
    stage(page)
      .locator('[data-stage-picture]')
      .evaluate((picture) =>
        picture.getAnimations({ subtree: true }).map((animation) => {
          const timing = animation.effect!.getComputedTiming()
          return { iterations: timing.iterations, end: timing.endTime }
        }),
      )
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await pickStep(page, 2)
  const played = await animations()
  expect(played.length).toBeGreaterThan(0)
  for (const animation of played) {
    expect(animation.iterations).toBe(1)
    expect(Number(animation.end)).toBeLessThan(5000)
  }

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await pickStep(page, 3)
  expect(await animations()).toEqual([])
})

test('under reduced motion the stage has no Pause or Play', async ({
  page,
}) => {
  await page.goto('/')
  await expect(stage(page).getByRole('button')).toHaveCount(1)
  await expect(
    stage(page).getByRole('button', { name: 'Start with step 1', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: /Pause|Play/ })).toHaveCount(0)
})

test('on a phone, picking a step, also the first after the overview, does not move the page under it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 400, height: 860 })
  for (const [path, list, start] of [
    ['/', 'Six steps', 'Start with your style'],
    ['/cs', 'Šest kroků', 'Začněte svým stylem'],
  ] as const) {
    await page.goto(path)
    const buttons = page.getByRole('list', { name: list }).getByRole('button')
    const startLink = page.getByRole('link', { name: start })
    await expect(page.locator('[data-stage-overview]')).toBeVisible()
    await expect(buttons.locator('[aria-current]')).toHaveCount(0)
    // Where it stands on the page, not on the screen: the pick brings the stage into sight.
    const pageY = () =>
      startLink.evaluate(
        (link) => link.getBoundingClientRect().top + window.scrollY,
      )
    const before = await pageY()
    const fourth = buttons.nth(3)
    await expect(async () => {
      await fourth.click()
      await expect(fourth).toHaveAttribute('aria-current', 'step', {
        timeout: 1000,
      })
    }).toPass()
    expect(await pageY()).toBe(before)
  }
})

test('the sofa on step 4 can be moved, by keys or by drag, and the page says whether it fits (H2)', async ({
  page,
}) => {
  await page.goto('/')
  await comesAlive(page)
  await page.getByRole('button', { name: /Furniture, to size/ }).click()
  const sofa = page.getByRole('button', { name: /^Sofa, 200 cm wide/ })
  const pill = stage(page).locator('svg text', {
    hasText: /^Fits$|Does not fit here|Blocks the door/,
  })
  // Under reduced motion there is no demo: the sofa waits where it would leave it, handed over.
  await expect(sofa).toHaveAccessibleDescription('Fits')
  await expect(pill).toHaveText('Fits')
  await expect(stage(page).getByText('Your turn: drag the sofa')).toBeVisible()
  await expect(stage(page).getByRole('button', { name: 'Replay' })).toHaveCount(
    0,
  )

  // From the keyboard: 50 cm a step with Shift, 10 cm without; into the door's swing.
  await sofa.focus()
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight'])
    await page.keyboard.press(key)
  for (const key of ['Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowDown'])
    await page.keyboard.press(key)
  await expect(sofa).toHaveAccessibleDescription('Blocks the door')
  await expect(pill).toHaveText('Blocks the door')

  // Dragged up and to the left, onto the coffee table.
  const box = await sofa.boundingBox()
  if (!box) throw new Error('no sofa')
  const scale = box.width / 160
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(
    box.x + box.width / 2 - 140 * scale,
    box.y + box.height / 2 - 20 * scale,
    { steps: 8 },
  )
  await page.mouse.up()
  await expect(sofa).toHaveAccessibleDescription('Does not fit here')
  await expect(pill).toHaveText('Does not fit here')
})

test('step 4 first shows what the sofa does, once, then hands it over; Replay plays it again, a key ends it (H2)', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await comesAlive(page)
  const fourth = page.getByRole('button', { name: /Furniture, to size/ })
  await fourth.click()
  const sofa = page.getByRole('button', { name: /^Sofa, 200 cm wide/ })
  const pill = stage(page).locator('svg text', {
    hasText: /^Fits$|Does not fit here|Blocks the door/,
  })
  const turn = stage(page).getByText('Your turn: drag the sofa')
  // Fits, then in the door's way, then fits again in a good place; then it is the visitor's.
  await expect(pill).toHaveText('Blocks the door', { timeout: 4000 })
  await expect(turn).toHaveCSS('opacity', '0')
  await expect(pill).toHaveText('Fits', { timeout: 4000 })
  await expect(turn).toHaveCSS('opacity', '1', { timeout: 2000 })
  // Only the visitor's own moves are read out, so the description never changed.
  await expect(sofa).toHaveAccessibleDescription('Fits')

  // Replay; a key ends it at once, and the sofa stays where the demo had it.
  await stage(page).getByRole('button', { name: 'Replay' }).click()
  await expect(pill).toHaveText('Blocks the door', { timeout: 4000 })
  await page.keyboard.press('Shift')
  await expect(turn).toHaveCSS('opacity', '1')
  const stopped = await sofa.boundingBox()
  await page.waitForTimeout(800)
  expect(await sofa.boundingBox()).toEqual(stopped)

  // Back on the step later: no demo, the visitor's turn at once.
  await page.getByRole('button', { name: /The plan of your flat/ }).click()
  await fourth.click()
  await expect(turn).toHaveCSS('opacity', '1')
  await expect(pill).toHaveText('Fits')
})

test('steps 5 and 6 first show what they do, once; Replay plays it again, a key ends it; none under reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await comesAlive(page)
  const fifth = page.getByRole('button', { name: /A real product/ })
  await fifth.click()
  const link = stage(page).locator('svg text').first()
  const price = stage(page).getByText('12 990 Kč')
  const linkLine = stage(page).getByText('Any shop’s link: size and price')
  // The link is typed in before the card fills; the line under it waits for the end.
  await expect(link).not.toHaveText('bonami.cz/p/sofa-lido')
  await expect(linkLine).toHaveCSS('opacity', '0')
  await expect(link).toHaveText('bonami.cz/p/sofa-lido', { timeout: 3000 })
  await expect(price).toBeVisible()
  await expect(linkLine).toHaveCSS('opacity', '1', { timeout: 3000 })
  // Replay, and a key ends it at once, as the still picture.
  await stage(page).getByRole('button', { name: 'Replay' }).click()
  await expect(link).not.toHaveText('bonami.cz/p/sofa-lido')
  await page.keyboard.press('Shift')
  await expect(link).toHaveText('bonami.cz/p/sofa-lido')
  await expect(linkLine).toHaveCSS('opacity', '1')

  await page.getByRole('button', { name: /The catalogue/ }).click()
  const pickLine = stage(page).getByText('Only what fits, the best first')
  await expect(pickLine).toHaveCSS('opacity', '0')
  await expect(pickLine).toHaveCSS('opacity', '1', { timeout: 5000 })
  await expect(stage(page).getByText('Sofa Lido')).toBeVisible()

  // Back on step 5: no demo again in this visit.
  await fifth.click()
  await expect(link).toHaveText('bonami.cz/p/sofa-lido')
  await expect(linkLine).toHaveCSS('opacity', '1')

  // Under reduced motion: the still pictures at once, nothing to replay.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  // The page comes as a file: a click before React has taken it over picks no step.
  await comesAlive(page)
  await page.getByRole('button', { name: /The catalogue/ }).click()
  await expect(pickLine).toHaveCSS('opacity', '1')
  await expect(stage(page).getByRole('button', { name: 'Replay' })).toHaveCount(
    0,
  )
})

test('on a phone the hand-over lines of steps 5 and 6 take one line, in Czech too', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/cs')
  await comesAlive(page)
  for (const [step, text] of [
    [/Skutečný produkt/, /obchodu/],
    [/Katalog/, /vejde/],
  ] as const) {
    await page.getByRole('button', { name: step }).first().click()
    // Not the step's caption over the picture, which says nearly the same.
    const line = page
      .locator('p:not([data-stage-caption] p)')
      .filter({ hasText: text })
    await expect(line).toBeVisible()
    const box = await line.boundingBox()
    expect(box?.height ?? 0).toBeLessThanOrEqual(24)
  }
})

const reveal = (page: Page) => page.locator('[data-stage-overview]')
const revealAnimations = (page: Page) =>
  reveal(page).evaluate((picture) =>
    picture.getAnimations({ subtree: true }).map((animation) => {
      const timing = animation.effect!.getComputedTiming()
      return { iterations: timing.iterations, end: Number(timing.endTime) }
    }),
  )

test('the overview draws its plan once per visit, in under 5 s, then shows it as it ends (H1)', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-reveal', '')
  const played = await revealAnimations(page)
  expect(played.length).toBeGreaterThan(20)
  for (const animation of played) {
    expect(animation.iterations).toBe(1)
    expect(animation.end).toBeLessThan(5000)
  }
  // Ends by itself, and the sum stands at its last value.
  await expect(page.locator('html')).not.toHaveAttribute('data-reveal', {
    timeout: 6000,
  })
  await expect(reveal(page)).toContainText('€1,850 / €2,400')

  // Again in the same visit: the last frame at once.
  await page.reload()
  await expect(reveal(page)).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-reveal')
  expect(await revealAnimations(page)).toEqual([])
  await expect(reveal(page)).toContainText('€1,850 / €2,400')
})

test('a key or a click ends the reveal at once (H1)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/cs')
  await expect(page.locator('html')).toHaveAttribute('data-reveal', '')
  await page.keyboard.press('Shift')
  await expect(page.locator('html')).not.toHaveAttribute('data-reveal')
  expect(await revealAnimations(page)).toEqual([])
  await expect(reveal(page)).toContainText('46 200 Kč / 60 000 Kč')
})

test('under reduced motion the overview is its last frame from the start (H1)', async ({
  page,
}) => {
  await page.goto('/')
  await expect(reveal(page)).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-reveal')
  expect(await revealAnimations(page)).toEqual([])
})
