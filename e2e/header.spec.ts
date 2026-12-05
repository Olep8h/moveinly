import { expect, test } from './fixtures'

// A page's header fits a phone (owner, 2026-12-05: at 390 px "moveinly" touched "Projekty" and the
// row ran past the screen): nothing sticks out, and the logo keeps its clear space.
for (const width of [360, 390])
  for (const path of ['/', '/cs', '/cs/account', '/cs/style'])
    test(`the header of ${path} fits ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 })
      await page.goto(path)
      const header = page.locator('header').first()
      await expect(header.getByRole('link', { name: /moveinly/ })).toBeVisible()
      // Wait for the session's answer, which may change what the header shows.
      await expect(header.getByTestId('account-link-skeleton')).toHaveCount(0)
      const layout = await header.evaluate((element) => {
        const controls = [...element.querySelectorAll('a, button')]
          .filter((control) => control.getClientRects().length > 0)
          .map((control) => control.getBoundingClientRect())
        return {
          right: Math.max(...controls.map((box) => box.right)),
          logoRight: controls[0]?.right ?? 0,
          nextLeft: controls[1]?.left ?? Infinity,
          screen: document.documentElement.clientWidth,
        }
      })
      expect(layout.right).toBeLessThanOrEqual(layout.screen - 16)
      expect(layout.nextLeft - layout.logoRight).toBeGreaterThanOrEqual(12)
    })
