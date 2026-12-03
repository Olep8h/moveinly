import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import { makePlanPng } from './support/png'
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
