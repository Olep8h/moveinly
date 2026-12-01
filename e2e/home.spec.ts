import { expect, test } from './fixtures'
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
  await expect(steps(page)).toHaveText([
    /Your style/,
    /An account/,
    /The plan of your flat/,
    /Furniture, to size/,
    /A real product/,
    /The catalogue/,
  ])
  await expect(steps(page).first()).toHaveAttribute('aria-current', 'step')
  await expect(stage(page).getByRole('img')).toHaveAccessibleName(
    'Four room photos, one picked',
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

test('under reduced motion the steps stay where they are', async ({ page }) => {
  // The browser tests run with reduced motion (playwright.config.ts).
  await page.goto('/')
  await expect(steps(page).first()).toHaveAttribute('aria-current', 'step')
  await page.waitForTimeout(5000)
  await expect(steps(page).first()).toHaveAttribute('aria-current', 'step')
  await expect(steps(page).nth(1)).not.toHaveAttribute('aria-current')
})

test('the steps move on by themselves, and stop once one is picked', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  // Every 4 s, counted from when the page has started up (slower while other tests run).
  await expect(steps(page).nth(1)).toHaveAttribute('aria-current', 'step', {
    timeout: 15_000,
  })
  await steps(page).nth(4).click()
  await expect(steps(page).nth(4)).toHaveAttribute('aria-current', 'step')
  await page.waitForTimeout(5000)
  await expect(steps(page).nth(4)).toHaveAttribute('aria-current', 'step')
})

test('on a phone, picking a step does not move the page under it', async ({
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
    await expect(buttons.first()).toHaveAttribute('aria-current', 'step')
    const before = await startLink.boundingBox()
    const fourth = buttons.nth(3)
    await expect(async () => {
      await fourth.click()
      await expect(fourth).toHaveAttribute('aria-current', 'step', {
        timeout: 1000,
      })
    }).toPass()
    const after = await startLink.boundingBox()
    expect(after?.y).toBe(before?.y)
  }
})

const pauseButton = (page: Page) =>
  stage(page).getByRole('button', { name: 'Pause the steps' })
const playButton = (page: Page) =>
  stage(page).getByRole('button', { name: 'Play the steps' })
const current = (page: Page) =>
  page.getByRole('list', { name: 'Six steps' }).locator('[aria-current="step"]')

test('Pause stops the steps, and Play moves them on again', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(pauseButton(page)).not.toHaveAttribute('aria-pressed')
  // A click that lands while the page is still starting up can be lost: try until it takes.
  await expect(async () => {
    await pauseButton(page).click({ timeout: 1000 })
    await expect(playButton(page)).toBeVisible({ timeout: 1000 })
  }).toPass()
  await expect(playButton(page)).toBeVisible()
  const paused = await current(page).textContent()
  await page.waitForTimeout(6000)
  expect(await current(page).textContent()).toBe(paused)

  await playButton(page).click()
  await expect(pauseButton(page)).toBeVisible()
  await expect(current(page)).not.toHaveText(paused ?? '', { timeout: 15_000 })
})

test('the steps wait while the pointer is over the stage', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  // Pause and Play once: the page has started up and listens to the pointer.
  await expect(async () => {
    await pauseButton(page).click({ timeout: 1000 })
    await expect(playButton(page)).toBeVisible({ timeout: 1000 })
  }).toPass()
  await playButton(page).click()
  await stage(page).getByRole('img').hover()
  const held = await current(page).textContent()
  await page.waitForTimeout(6000)
  expect(await current(page).textContent()).toBe(held)
  // The pointer goes away: the steps move on.
  await page.mouse.move(0, 0)
  await expect(current(page)).not.toHaveText(held ?? '', { timeout: 15_000 })
  await expect(pauseButton(page)).toBeVisible()
})

test('under reduced motion the Pause button is in the page, but not shown', async ({
  page,
}) => {
  // The browser tests run with reduced motion (playwright.config.ts).
  await page.goto('/')
  // A pick that takes: the page has started up in the browser.
  const fourth = steps(page).nth(3)
  await expect(async () => {
    await fourth.click()
    await expect(fourth).toHaveAttribute('aria-current', 'step', {
      timeout: 1000,
    })
  }).toPass()
  // Rendered as it was on the server (the same first render), only hidden by CSS: no flash.
  const toggle = stage(page).locator('button', { hasText: /^(Pause|Play)$/ })
  await expect(toggle).toHaveCount(1)
  await expect(toggle).toBeHidden()
  await expect(stage(page).getByRole('button')).toHaveCount(0)
})
