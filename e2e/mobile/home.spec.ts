import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import { watchLayoutShifts } from '../support/layoutShifts'
import { comesAlive } from '../support/visit'

// The home page on a phone (mobile audit, findings 4, 14, 15).

/** How much of `selector` is on the screen, from 0 to 1. */
const shownShare = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => {
    const box = element.getBoundingClientRect()
    const top = Math.max(0, box.top)
    const bottom = Math.min(window.innerHeight, box.bottom)
    return Math.max(0, bottom - top) / box.height
  })

test('the first screen has the main button, and the steps play on it without scrolling', async ({
  page,
}) => {
  await page.clock.install()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const shifts = await watchLayoutShifts(page)
  await page.goto('/cs')
  const stage = page.locator('#home-stage')
  const start = page.getByRole('link', { name: 'Začněte svým stylem' })
  await expect(start).toBeInViewport({ ratio: 1 })
  // The heading, the buttons, the stage, the list.
  const tops = await Promise.all(
    [
      page.getByRole('heading', { level: 1 }),
      start,
      stage,
      page.getByRole('list', { name: 'Šest kroků' }),
    ].map(async (part) => (await part.boundingBox())?.y ?? NaN),
  )
  expect(tops).toEqual([...tops].sort((a, b) => a - b))

  await expect(async () => {
    await page.clock.runFor(1000)
    await expect(stage).toContainText('Krok 2 z 6', { timeout: 100 })
  }).toPass({ intervals: [1] })
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  const { total, entries } = await shifts.read(0)
  if (total !== null)
    expect(total, JSON.stringify(entries, null, 2)).toBeLessThan(0.01)
})

test('a step tapped in the list brings the stage into sight', async ({
  page,
}) => {
  await page.goto('/')
  await comesAlive(page)
  const steps = page
    .getByRole('list', { name: 'Six steps' })
    .getByRole('button')
  await expect(page.locator('[data-stage-overview]')).toBeVisible()
  // On a phone the stage stands over the steps: out of sight once the list is scrolled to.
  await steps.nth(3).evaluate((step) => step.scrollIntoView({ block: 'start' }))
  expect(await shownShare(page, '#home-stage')).toBeLessThan(1)
  await steps.nth(3).tap()
  await expect(steps.nth(3)).toHaveAttribute('aria-current', 'step')
  await expect.poll(() => shownShare(page, '#home-stage')).toBe(1)
  await expect(
    page.getByRole('button', { name: /^Sofa, 200 cm wide/ }),
  ).toBeInViewport()
})

test('the steps stand still while the stage is off the screen, a scrolling finger does not stop them, a tap does, and the page never moves', async ({
  page,
}) => {
  await page.clock.install()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // Low enough that the list alone fills the screen.
  const { width } = page.viewportSize() ?? { width: 390 }
  await page.setViewportSize({ width, height: 480 })
  await page.goto('/cs')
  const stage = page.locator('#home-stage')
  const pause = stage.getByRole('button', { name: 'Pozastavit kroky' })
  const pageHeight = () =>
    page.evaluate(() => document.documentElement.scrollHeight)
  await expect(pause).toBeAttached()
  // Scrolled down to the list, the stage off the screen: nothing plays.
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  )
  await expect.poll(() => shownShare(page, '#home-stage')).toBeLessThan(0.5)
  const counter = stage.locator('p[aria-live]')
  const held = (await counter.textContent()) ?? ''
  await page.clock.runFor(30_000)
  await expect(counter).toHaveText(held)
  const height = await pageHeight()

  await stage.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await expect(async () => {
    await page.clock.runFor(1000)
    await expect(stage).toContainText('Krok 1 z 6', { timeout: 100 })
  }).toPass()
  // What the step is stands over its picture: the list is off the screen.
  await expect(stage.locator('[data-stage-caption]')).toContainText('Váš styl')
  expect(await pageHeight()).toBe(height)

  // A finger that goes down to scroll the page.
  await stage.dispatchEvent('pointerdown', { pointerType: 'touch' })
  await page.clock.runFor(4000)
  await expect(stage).toContainText('Krok 2 z 6')
  expect(await pageHeight()).toBe(height)

  await stage.getByText('Krok 2 z 6').tap()
  await expect(pause).toHaveCount(0)
  await page.clock.runFor(60_000)
  await expect(stage).toContainText('Krok 2 z 6')
  expect(await pageHeight()).toBe(height)
})

for (const path of ['/', '/cs'])
  test(`${path}: the plan stands close under its caption`, async ({ page }) => {
    await page.goto(path)
    const stage = page.locator('#home-stage')
    const line = await stage
      .locator('[data-stage-caption] p')
      .last()
      .boundingBox()
    const plan = await stage.locator('[data-stage-overview] svg').boundingBox()
    if (!line || !plan) throw new Error('no box')
    // It was 40 px and more: the room kept for a step's second line stood empty over the plan.
    expect(plan.y - (line.y + line.height)).toBeGreaterThanOrEqual(0)
    expect(plan.y - (line.y + line.height)).toBeLessThanOrEqual(16)
  })

test('a step tapped before the page is alive is shown once it is', async ({
  page,
}) => {
  // The page comes as a file; its script is held back, as on a slow phone.
  const held: Array<() => void> = []
  let isHeld = true
  await page.route(/\/assets\/[^/]+\.js/, async (route) => {
    if (isHeld) await new Promise<void>((go) => held.push(go))
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'commit' })
  const steps = page
    .getByRole('list', { name: 'Six steps' })
    .getByRole('button')
  await steps.nth(3).tap()
  await expect.poll(() => held.length).toBeGreaterThan(0)
  await expect(steps.nth(3)).not.toHaveAttribute('aria-current')
  isHeld = false
  held.forEach((go) => go())
  await expect(steps.nth(3)).toHaveAttribute('aria-current', 'step')
  // Brought into sight, as after any tap on a step.
  await expect.poll(() => shownShare(page, '#home-stage')).toBeGreaterThan(0.9)
})

test('a tap on plain text of the demo takes over where the browser makes no click of it', async ({
  page,
}) => {
  // WebKit makes a click only of a tap on something that answers clicks: here the fingers alone.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  // Alive once React has left its mark on what it took over: a touch before that does nothing.
  await page.waitForFunction(() =>
    Object.keys(document.querySelector('#home-stage') ?? {}).some((key) =>
      key.startsWith('__reactProps'),
    ),
  )
  const stage = page.locator('#home-stage')
  const pause = stage.getByRole('button', { name: 'Pause the steps' })
  await expect(pause).toBeVisible()
  const touch = (lifted: { x: number; y: number }) =>
    stage
      .locator('[data-stage-caption] p')
      .first()
      .evaluate((line, to) => {
        const at = (x: number, y: number) => ({
          item: () => ({ clientX: x, clientY: y }),
        })
        const send = (type: string, name: string, x: number, y: number) => {
          const event = new Event(type, { bubbles: true, cancelable: true })
          Object.defineProperty(event, name, { value: at(x, y) })
          line.dispatchEvent(event)
        }
        send('touchstart', 'touches', 100, 100)
        send('touchend', 'changedTouches', to.x, to.y)
      }, lifted)
  // A finger that went up the page took nothing over.
  await touch({ x: 100, y: 40 })
  await expect(pause).toBeVisible()
  await touch({ x: 101, y: 102 })
  await expect(pause).toHaveCount(0)
})

test('the plan on the stage has labels a phone can read', async ({ page }) => {
  await page.goto('/')
  const living = page
    .locator('[data-stage-overview] text')
    .filter({ hasText: /^Living room\d/ })
  await expect(living).toBeVisible()
  // Its first line, on the screen: about 8 px or more (it was 5-6 px).
  const height = await living.evaluate(
    (text) => text.getBoundingClientRect().height / 2,
  )
  expect(height).toBeGreaterThanOrEqual(8)
  // And grown in its place: every room's name stays inside the drawing (Safari once scaled a bare
  // SVG text about the picture's corner, which put the bedroom's name off the stage).
  const outside = await page
    .locator('[data-stage-overview] svg')
    .first()
    .evaluate((svg) => {
      const box = svg.getBoundingClientRect()
      return [...svg.querySelectorAll('text')]
        .filter((text) => {
          const at = text.getBoundingClientRect()
          const x = at.left + at.width / 2
          const y = at.top + at.height / 2
          return x < box.left || x > box.right || y < box.top || y > box.bottom
        })
        .map((text) => text.textContent)
    })
  expect(outside).toEqual([])
})

test('the guest buttons fill the width, with no empty row under them', async ({
  page,
}) => {
  await page.goto('/cs')
  const actions = page.getByTestId('home-actions')
  const start = actions.getByRole('link', { name: 'Začněte svým stylem' })
  const account = actions.getByRole('link', { name: 'Už mám účet' })
  await expect(start).toBeVisible()
  const [box, startBox, accountBox] = await Promise.all([
    actions.boundingBox(),
    start.boundingBox(),
    account.boundingBox(),
  ])
  if (!box || !startBox || !accountBox) throw new Error('no box')
  expect(startBox.width).toBe(box.width)
  expect(accountBox.y).toBeGreaterThan(startBox.y)
  // The box ends where the second button does (give or take a pixel).
  expect(box.y + box.height - (accountBox.y + accountBox.height)).toBeLessThan(
    2,
  )
})

test.describe('signed in, with "Getting started" hidden', () => {
  test.use({ account: 'signed-in' })

  test('the one button leaves no gap above the stage, nor a jump the next time', async ({
    page,
  }) => {
    await page.route('**/api/account/getting-started', (route) =>
      route.fulfill({
        json: { status: 'ok', dismissed: true, choseFromCatalogue: false },
      }),
    )
    const actions = page.getByTestId('home-actions')
    const projects = actions.getByRole('link', { name: 'Open my projects' })
    /** From the button's bottom to the stage's top. */
    const gap = async () => {
      const button = await projects.boundingBox()
      const stage = await page.locator('#home-stage').boundingBox()
      if (!button || !stage) throw new Error('no box')
      return stage.y - (button.y + button.height)
    }
    await page.goto('/')
    await expect(projects).toBeVisible()
    // The gap between the two parts of the page (40 px), and no empty row for "Continue" (48 px more).
    await expect.poll(gap).toBeLessThanOrEqual(41)

    // The next visit knows it from the first paint: the stage does not move.
    const shifts = await watchLayoutShifts(page)
    await page.reload()
    const fontsReady = await shifts.fontsReady()
    await expect(projects).toBeVisible()
    expect(await gap()).toBeLessThanOrEqual(41)
    const { total, entries } = await shifts.read(fontsReady)
    if (total !== null)
      expect(total, JSON.stringify(entries, null, 2)).toBeLessThan(0.01)
  })
})
