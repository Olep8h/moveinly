import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'

// A page's header on a phone (owner, 2026-12-17): a page with one link has it on the logo's row.

/** How far apart the middles of the logo and of the link are, up and down. */
async function rowsApart(page: Page, link: string) {
  const header = page.locator('header').first()
  const boxes = await Promise.all([
    header.getByRole('link', { name: 'moveinly' }).boundingBox(),
    header.getByRole('link', { name: link, exact: true }).boundingBox(),
  ])
  const [logo, nav] = boxes.map((box) => (box ? box.y + box.height / 2 : NaN))
  return Math.abs(logo - nav)
}

const sidewaysScroll = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )

test.describe('signed in', () => {
  test.use({ account: 'signed-in' })
  for (const [path, link] of [
    ['/', 'Projects'],
    ['/cs', 'Projekty'],
    ['/cs/account', 'Projekty'],
    // The account, feedback and the language beside it: the fullest of these rows.
    ['/style', 'Projects'],
    ['/cs/style', 'Projekty'],
    ['/projects/new', 'All projects'],
    ['/cs/projects/new', 'Všechny projekty'],
  ])
    test(`${path}: "${link}" stands on the logo's row`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await page.goto(path)
      await expect(
        page.locator('header').getByRole('link', { name: link, exact: true }),
      ).toBeVisible()
      await expect.poll(() => rowsApart(page, link)).toBeLessThan(4)
      expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0)
      // A finger finds it.
      const box = await page
        .locator('header')
        .getByRole('link', { name: link, exact: true })
        .boundingBox()
      expect(box?.height).toBeGreaterThanOrEqual(40)
      // Too narrow for one row (a small phone, large text): the links go under the logo.
      await page.setViewportSize({ width: 320, height: 568 })
      expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0)
    })

  for (const path of ['/projects', '/cs/projects', '/cs/catalog'])
    test(`${path} does not scroll sideways at 360 px`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect.poll(() => sidewaysScroll(page)).toBeLessThanOrEqual(0)
      // Nor is a button cut off by a box that hides what runs over.
      const cut = await page.locator('main button').evaluateAll(
        (buttons) =>
          buttons.filter((button) => {
            const box = button.getBoundingClientRect()
            return box.width > 0 && box.right > window.innerWidth
          }).length,
      )
      expect(cut).toBe(0)
    })
})
