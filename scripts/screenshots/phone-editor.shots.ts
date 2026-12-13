// Pictures of the project screen in the phone's layout (360, 390, 430 upright, 844 × 390 sideways)
// and of the tablet's (768): the plan, a piece's sheet and its Move buttons, a room's sheet, the
// "⋯" menu, the furniture sheet, the finder, the 3D view and the walk. See phone-editor.config.ts.
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '../../e2e/fixtures'
import {
  BUSY_FLAT,
  PHONE_FLAT,
  openPhoneFlat,
  tapPlanAt,
} from '../../e2e/support/phoneFlat'
import type { Page } from '@playwright/test'

const OUT = process.env.PHONE_SHOTS_OUT ?? join(tmpdir(), 'moveinly-phone')

const SIZES = [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 844, height: 390 },
  { width: 768, height: 1024 },
] as const

async function shoot(page: Page, name: string) {
  const { width = 0, height = 0 } = page.viewportSize() ?? {}
  const browser = page.context().browser()?.browserType().name()
  await page.screenshot({
    path: join(
      OUT,
      `${name}-${width}x${height}${browser === 'webkit' ? '-webkit' : ''}.png`,
    ),
    scale: 'css',
  })
}

for (const size of SIZES) {
  test.describe(`${size.width}x${size.height}`, () => {
    test.use({
      viewport: size,
      isMobile: true,
      hasTouch: true,
      account: 'signed-in',
      accountProjects: [PHONE_FLAT],
    })
    test.skip(
      ({ browserName }) => browserName === 'webkit' && size.width !== 390,
      'WebKit only at 390',
    )

    test('plan, sheets and menu', async ({ page }) => {
      await openPhoneFlat(page)
      await page.waitForTimeout(800)
      await shoot(page, 'plan')
      if (size.width >= 768 && size.height > 500) {
        // The tablet: the full editor.
        await tapPlanAt(page, { x: 2500, y: 3450 })
        await page.waitForTimeout(300)
        await shoot(page, 'tablet-selected')
        const show = page.getByTestId('panel-show')
        if (await show.isVisible()) await show.click()
        await page.waitForTimeout(300)
        await shoot(page, 'tablet-panel')
        return
      }
      await tapPlanAt(page, { x: 2500, y: 3450 })
      await expect(page.getByTestId('item-sheet')).toBeVisible()
      await page.waitForTimeout(400)
      await shoot(page, 'item-sheet')
      await page.getByTestId('item-sheet-move').click()
      await page.waitForTimeout(300)
      await shoot(page, 'item-move')
      await page.getByRole('button', { name: 'Done' }).click()
      await page.getByRole('button', { name: 'Close' }).click()
      await tapPlanAt(page, { x: 6900, y: 600 })
      await expect(page.getByTestId('room-sheet')).toBeVisible()
      await page.waitForTimeout(300)
      await shoot(page, 'room-sheet')
      await page.getByRole('button', { name: 'Close' }).click()
      await page.getByTestId('phone-menu').click()
      await page.waitForTimeout(300)
      await shoot(page, 'menu')
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Add furniture' }).click()
      await page.waitForTimeout(400)
      await shoot(page, 'furniture-sheet')
    })

    test('3D and walk', async ({ page }) => {
      await openPhoneFlat(page)
      await page.getByRole('button', { name: '3D' }).click()
      await expect(page.getByTestId('view3d')).toBeVisible()
      await page.waitForTimeout(1500)
      await shoot(page, '3d')
      await page.getByRole('button', { name: 'Walk' }).click()
      await page.waitForTimeout(1500)
      await shoot(page, 'walk')
    })
  })
}

// The owner's review of 2026-12-13: labels on a wide flat, and the piece above its sheets.
test.describe('busy flat', () => {
  test.use({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
    account: 'signed-in',
    accountProjects: [BUSY_FLAT],
  })

  test('labels and sheets', async ({ page }) => {
    await openPhoneFlat(page, BUSY_FLAT)
    await page.waitForTimeout(800)
    await shoot(page, 'busy-plan')
    for (const [name, at] of [
      ['balcony', { x: -1300, y: 3450 }],
      ['room-2', { x: 2500, y: 2000 }],
      ['room-4', { x: 10300, y: 4500 }],
    ] as const) {
      await tapPlanAt(page, at)
      await expect(page.getByTestId('room-sheet')).toBeVisible()
      await page.waitForTimeout(400)
      await shoot(page, `busy-${name}`)
      await page.getByRole('button', { name: 'Close' }).click()
    }
    await tapPlanAt(page, { x: 4600, y: 3350 })
    await expect(page.getByTestId('item-sheet')).toBeVisible()
    await page.waitForTimeout(400)
    await shoot(page, 'busy-item')
    await page.getByTestId('item-sheet-move').click()
    await page.waitForTimeout(400)
    await shoot(page, 'busy-move')
  })
})
