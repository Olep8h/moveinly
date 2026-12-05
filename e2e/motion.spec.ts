import { expect, test } from './fixtures'
import { accountProject, emptyPlan } from './support/accountProjects'
import type { Page } from '@playwright/test'

// Motion M1 (`docs/DESIGN.md`, "Motion"). The suite runs with reduced motion; these tests turn it
// off where the movement itself is what they check, and check that reduced motion shows the end.
test.use({ account: 'signed-in' })

const list = (page: Page) => page.getByRole('dialog', { name: 'Shopping list' })
const form = (page: Page) => page.getByRole('dialog', { name: /product/i })

/** Adds a product with no item from the shopping list, and closes the list. */
async function addProduct(page: Page, name: string, price: string) {
  await page.getByTestId('shopping-open').click()
  await list(page).getByTestId('shopping-add').click()
  await form(page).getByLabel('Name').fill(name)
  await form(page).getByLabel('Price').fill(price)
  await form(page).getByLabel('Currency').selectOption('EUR')
  await form(page).getByTestId('product-submit').click()
  await expect(list(page).getByText(name)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(list(page)).toBeHidden()
}

/** The header's sum, read on every frame for `ms`. */
/**
 * The header's sum at every frame from now until it shows `final` (at most `limitMs`). Started before
 * the click that changes it; it waits for the end, not a fixed time, as a slow runner's WebKit
 * (about 10 frames a second on CI) takes most of a second for the click itself.
 */
async function sumsUntil(
  page: Page,
  final: string,
  limitMs = 3000,
): Promise<string[]> {
  return page.evaluate(
    async ({ wanted, ms }) => {
      const button = document.querySelector('[data-testid="shopping-open"]')
      const seen: string[] = []
      const end = performance.now() + ms
      while (performance.now() < end) {
        const text = button?.textContent ?? ''
        seen.push(text)
        if (text.includes(wanted)) break
        await new Promise(requestAnimationFrame)
      }
      return seen
    },
    { wanted: final, ms: limitMs },
  )
}

test('the header’s sum rolls to the new value, and shows it at once under reduced motion (A4)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await addProduct(page, 'Light bulbs', '4.5')
  await expect(page.getByTestId('shopping-open')).toContainText('€4.50')

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.getByTestId('shopping-open').click()
  await list(page).getByTestId('shopping-add').click()
  await form(page).getByLabel('Name').fill('Lamp')
  await form(page).getByLabel('Price').fill('100')
  await form(page).getByLabel('Currency').selectOption('EUR')
  const watching = sumsUntil(page, '€104.50')
  await form(page).getByTestId('product-submit').click()
  const seen = await watching
  // It rolls: on its way it shows sums between the two, at least two different ones.
  const between = new Set(
    seen.filter((text) => text.includes('€') && !/€4\.50|€104\.50/.test(text)),
  )
  expect(between.size, seen.join(' | ')).toBeGreaterThanOrEqual(2)
  await expect(page.getByTestId('shopping-open')).toContainText('€104.50')

  await page.keyboard.press('Escape')
  // The list leaves with its animation; the setting changes once it is gone.
  await expect(list(page)).toBeHidden()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByTestId('shopping-open').click()
  await list(page).getByTestId('shopping-add').click()
  await form(page).getByLabel('Name').fill('Rug')
  await form(page).getByLabel('Price').fill('10')
  await form(page).getByLabel('Currency').selectOption('EUR')
  const watchingReduced = sumsUntil(page, '€114.50')
  await form(page).getByTestId('product-submit').click()
  const seenReduced = await watchingReduced
  expect(
    seenReduced.filter(
      (text) => text.includes('€') && !/€104\.50|€114\.50/.test(text),
    ),
  ).toEqual([])
  await expect(page.getByTestId('shopping-open')).toContainText('€114.50')
})

/** A project of one room (6 × 4 m), so its card and the editor draw a plan. */
const FLAT = {
  ...accountProject('5b0f7c1e-2a44-4c3e-9d1a-7f3e2b9c4d10', 'Flat in Brno'),
  plan: {
    ...emptyPlan(),
    rooms: [
      {
        id: 'room-1',
        name: 'Living room',
        kind: 'room',
        points: [
          { id: 'p-1', x: 0, y: 0 },
          { id: 'p-2', x: 6000, y: 0 },
          { id: 'p-3', x: 6000, y: 4000 },
          { id: 'p-4', x: 0, y: 4000 },
        ],
      },
    ],
  },
}

/**
 * Notes, from now on, every element that is given a `view-transition-name` and whether `<html>`
 * carries the transition's class (`window.__transition`).
 */
async function watchTransition(page: Page) {
  await page.evaluate(() => {
    const seen = { rootClass: false, names: [] as string[], standIn: false }
    Object.assign(window, { __transition: seen })
    const note = (element: Element) => {
      if (!(element instanceof HTMLElement || element instanceof SVGElement))
        return
      const name = element.style.getPropertyValue('view-transition-name')
      if (name)
        seen.names.push(
          `${name}:${element.tagName.toLowerCase()}${element.hasAttribute('data-canvas-stand-in') ? '[stand-in]' : ''}`,
        )
      if (element.hasAttribute('data-canvas-stand-in')) seen.standIn = true
    }
    new MutationObserver((records) => {
      if (document.documentElement.classList.contains('project-transition'))
        seen.rootClass = true
      for (const record of records) {
        if (record.type === 'attributes' && record.target instanceof Element)
          note(record.target)
        for (const node of record.addedNodes)
          if (node instanceof Element) {
            note(node)
            node.querySelectorAll('[data-canvas-stand-in]').forEach(note)
          }
      }
    }).observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['style', 'class'],
    })
  })
}

const transitionSeen = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as unknown as {
          __transition: {
            rootClass: boolean
            names: string[]
            standIn: boolean
          }
        }
      ).__transition,
  )

test.describe('a project opens from its card (A1)', () => {
  test.use({ accountProjects: [FLAT] })

  test('the card grows into the editor and the editor goes back into it', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/projects')
    const open = page.getByRole('link', { name: 'Open Flat in Brno' })
    await expect(open).toBeVisible()
    const supported = await page.evaluate(
      () => typeof document.startViewTransition === 'function',
    )
    await watchTransition(page)
    await open.click()
    await expect(page.getByTestId('project-name')).toHaveValue('Flat in Brno')
    // The stand-in goes once the canvas has drawn the plan.
    await expect(page.locator('canvas').first()).toBeVisible()
    await expect(page.locator('[data-canvas-stand-in]')).toHaveCount(0)
    const opened = await transitionSeen(page)
    expect(opened.standIn).toBe(true)
    if (supported) {
      expect(opened.rootClass).toBe(true)
      expect(opened.names).toEqual(
        expect.arrayContaining([
          'project-plan:svg',
          'project-title:a',
          'project-plan:div[stand-in]',
          'project-title:input',
        ]),
      )
    } else expect(opened.rootClass).toBe(false)
    // Nothing keeps a name or the class once it is over.
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document.documentElement.classList.contains('project-transition') ||
            [...document.querySelectorAll('*')].some(
              (element) =>
                element instanceof HTMLElement &&
                element.style.getPropertyValue('view-transition-name') !== '',
            ),
        ),
      )
      .toBe(false)

    await watchTransition(page)
    await page.getByRole('link', { name: 'All projects' }).click()
    await expect(open).toBeVisible()
    // The card's names are given once the list is there (a moment after it shows).
    if (supported)
      await expect
        .poll(async () => (await transitionSeen(page)).names)
        .toEqual(
          expect.arrayContaining([
            'project-plan:div[stand-in]',
            'project-title:input',
            'project-plan:svg',
            'project-title:a',
          ]),
        )
    else expect((await transitionSeen(page)).rootClass).toBe(false)
  })

  test('under reduced motion a card simply opens the editor, and the canvas still has its stand-in', async ({
    page,
  }) => {
    await page.goto('/projects')
    await watchTransition(page)
    await page.getByRole('link', { name: 'Open Flat in Brno' }).click()
    await expect(page.getByTestId('project-name')).toHaveValue('Flat in Brno')
    await expect(page.locator('canvas').first()).toBeVisible()
    await expect(page.locator('[data-canvas-stand-in]')).toHaveCount(0)
    const seen = await transitionSeen(page)
    expect(seen.rootClass).toBe(false)
    expect(seen.names).toEqual([])
  })
})

test('under reduced motion a closed dialog is gone at once, so the next key reaches the page (A7)', async ({
  page,
}) => {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByTestId('shopping-open').click()
  await expect(list(page)).toBeVisible()
  const dialogsLeft = await page.evaluate(async () => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    // One turn of the event loop: no animation frame has come yet.
    await new Promise((resolve) => setTimeout(resolve, 0))
    return document.querySelectorAll('[role="dialog"]').length
  })
  expect(dialogsLeft).toBe(0)
})
