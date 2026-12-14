import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import { makePlanPng } from './support/png'
import { answer, projectsRequestOf } from './support/accountProjects'
import type { Page } from '@playwright/test'

/**
 * Failures that used to be silent (the states audit of 2026-12-02, bug 9): each one now says
 * what happened, and offers "Try again" where asking again can help.
 */

test.use({ account: 'signed-in' })

const planImagePanel = async (page: Page) =>
  (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Plan image',
  })

/** Opens a new project and adds a plan image; resolves once the plan with it is stored. */
async function projectWithPlanImage(page: Page) {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByTestId('underlay-file-input').setInputFiles({
    name: 'plan.png',
    mimeType: 'image/png',
    buffer: makePlanPng(400, 200),
  })
  await expect(await planImagePanel(page)).toContainText('plan.png')
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<boolean>((resolve, reject) => {
            const open = indexedDB.open('moveinly')
            open.onerror = () => reject(open.error)
            open.onsuccess = () => {
              const read = open.result
                .transaction('projects')
                .objectStore('projects')
                .getAll()
              read.onsuccess = () => {
                const projects = read.result as {
                  plan?: { underlay?: unknown }
                }[]
                open.result.close()
                resolve(projects.some((project) => project.plan?.underlay))
              }
              read.onerror = () => reject(read.error)
            }
          }),
      ),
    )
    .toBe(true)
}

test.describe('the plan image of an opened project', () => {
  test('a file gone from this browser is said, not dropped silently', async ({
    page,
  }) => {
    await projectWithPlanImage(page)
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open('moveinly')
          open.onerror = () => reject(open.error)
          open.onsuccess = () => {
            const transaction = open.result.transaction('images', 'readwrite')
            transaction.objectStore('images').clear()
            transaction.oncomplete = () => {
              open.result.close()
              resolve()
            }
            transaction.onerror = () => reject(transaction.error)
          }
        }),
    )
    await page.reload()

    const panel = await planImagePanel(page)
    await expect(panel.getByRole('alert')).toHaveText(
      'The plan image is no longer in this browser, so it was taken off the plan. Add it again to trace over it.',
    )
    await expect(
      panel.getByRole('button', { name: 'Add plan image' }),
    ).toBeVisible()
  })

  test('a read that fails keeps the image and offers "Try again"', async ({
    page,
  }) => {
    await projectWithPlanImage(page)
    // The browser's storage refuses to read images until told otherwise.
    await page.addInitScript(() => {
      const flags = window as unknown as { failImageReads?: boolean }
      flags.failImageReads = true
      const get = IDBObjectStore.prototype.get
      IDBObjectStore.prototype.get = function (
        this: IDBObjectStore,
        query: IDBValidKey | IDBKeyRange,
      ) {
        if (this.name === 'images' && flags.failImageReads)
          throw new DOMException('Storage is not available', 'UnknownError')
        return get.call(this, query)
      }
    })
    await page.reload()

    const panel = await planImagePanel(page)
    await expect(panel.getByRole('alert')).toHaveText(
      "The plan image could not be read from this browser's storage.",
    )
    await page.evaluate(() => {
      ;(window as unknown as { failImageReads?: boolean }).failImageReads =
        false
    })
    await panel.getByRole('button', { name: 'Try again' }).click()
    await expect(panel).toContainText('plan.png')
    await expect(panel.getByRole('alert')).toHaveCount(0)
  })
})

/** The editor with a sofa selected and "Find in catalogue" pressed while its panel's code cannot be had. */
async function openFinderOffline(page: Page) {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  // Offline for the panel's own code (its chunk in a build, its module in development),
  // from the moment the editor is open: nothing asks for it before an item is selected.
  await page.route(panelCode, (route) => route.abort('internetdisconnected'))
  await page.route('**/api/catalogue', () => undefined)
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(x - 250, y - 150)
  await page.mouse.down()
  await page.mouse.move(x + 250, y + 150, { steps: 5 })
  await page.mouse.up()
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Sofa', exact: true })
    .click()
  const item = page.getByRole('region', { name: 'Item' })
  await item.getByRole('button', { name: 'Find in catalogue' }).click()
}
const panelCode = /\/CatalogueFinder(\.tsx|-[\w-]+\.js)(\?|$)/

test('"Find in catalogue" says when its panel cannot be loaded, and loads it on "Try again"', async ({
  page,
}) => {
  await openFinderOffline(page)
  const finder = page.getByRole('dialog', { name: 'Find in catalogue' })
  await expect(finder.getByRole('alert')).toHaveText(
    'The catalogue could not be opened. Check your connection and try again.',
  )
  await page.unroute(panelCode)
  await finder.getByRole('button', { name: 'Try again' }).click()
  await expect(finder.getByRole('alert')).toHaveCount(0)
  await expect(finder.getByRole('group', { name: 'Sort' })).toBeVisible()

  // The focus comes into the panel a moment after it is drawn (an effect; about 20 ms on
  // CI): an Escape pressed in between goes to the plan, and the panel stays.
  await expect(finder).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(finder).toHaveCount(0)
})

test('"Find in catalogue" keeps its frame while its panel is on its way, and Escape calls it off', async ({
  page,
}) => {
  await openFinderOffline(page)
  const finder = page.getByRole('dialog', { name: 'Find in catalogue' })
  const error = finder.getByRole('alert')
  await expect(error).toBeVisible()
  // A slow network now: the code comes when the test lets it.
  await page.unroute(panelCode)
  let arrive = () => {}
  const held = new Promise<void>((resolve) => (arrive = resolve))
  let isAsked = false
  await page.route(panelCode, async (route) => {
    isAsked = true
    await held
    await route.continue()
  })
  await finder.getByRole('button', { name: 'Try again' }).click()
  await expect.poll(() => isAsked).toBe(true)
  await expect(error).toHaveCount(0)
  await expect(finder).toBeVisible()
  await expect(finder.getByTestId('skeleton-row').first()).toBeVisible()
  // "Try again" is gone: the focus is in the frame, not lost to the page.
  await expect(finder).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(finder).toHaveCount(0)
  // The sofa is still selected, with the focus on the button that opened the panel.
  const trigger = page
    .getByRole('region', { name: 'Item' })
    .getByRole('button', { name: 'Find in catalogue' })
  await expect(trigger).toBeFocused()
  const arrived = page.waitForResponse(panelCode)
  arrive()
  await arrived
  await page.waitForTimeout(300)
  await expect(finder).toHaveCount(0)

  await trigger.click()
  await expect(finder.getByRole('group', { name: 'Sort' })).toBeVisible()
})

test.describe('/account', () => {
  test('the style line shows a skeleton while it loads, and an error with "Try again"', async ({
    page,
  }) => {
    let tasteAnswer: 'hold' | 'fail' | 'none' = 'hold'
    await page.route('**/api/taste**', async (route) => {
      if (tasteAnswer === 'hold') return
      if (tasteAnswer === 'fail')
        return route.fulfill({ status: 503, json: { status: 'unavailable' } })
      return route.fulfill({ json: { status: 'ok', taste: null } })
    })
    await page.goto('/account')
    const main = page.getByRole('main')
    await expect(
      main.getByRole('status').filter({ hasText: 'Loading your style' }),
    ).toBeAttached()
    await expect(main.getByTestId('style-summary-skeleton')).toBeVisible()

    tasteAnswer = 'fail'
    await page.reload()
    await expect(main.getByRole('alert')).toHaveText(
      'Your style could not be loaded.',
    )
    tasteAnswer = 'none'
    await main.getByRole('button', { name: 'Try again' }).click()
    await expect(
      main.getByRole('link', { name: 'Take the style quiz' }),
    ).toBeVisible()
    await expect(main.getByRole('alert')).toHaveCount(0)
  })

  test('"Download my data" is busy while it runs, and says when the account could not be asked', async ({
    page,
  }) => {
    let release: () => void = () => {}
    const released = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route('**/_serverFn/**', async (route) => {
      if (!projectsRequestOf(route.request())) return route.fallback()
      await released
      return answer(route, { status: 'unavailable' })
    })
    await page.goto('/account')
    const main = page.getByRole('main')
    const button = main.getByRole('button', {
      name: 'Download all my projects',
    })
    await button.click()
    await expect(button).toBeDisabled()
    await expect(main.getByRole('status')).toContainText([
      'Gathering your data…',
    ])

    const download = page.waitForEvent('download')
    release()
    expect((await download).suggestedFilename()).toBe('moveinly-export.json')
    await expect(button).toBeEnabled()
    await expect(main.getByRole('status')).toContainText([
      'Your account could not be reached, so the file holds what this browser has: some projects or settings may be missing.',
    ])
  })
})
