import { test } from '../../e2e/fixtures'
import { PHONE_FLAT, openPhoneFlat } from '../../e2e/support/phoneFlat'

/** The export menu on a desktop and the phone's "⋯" with the plan as a PDF. */
const OUT = process.env.SHOTS_OUT ?? 'docs/reviews/2026-12-17-plan-pdf'

test.use({ account: 'signed-in', accountProjects: [PHONE_FLAT] })

test('desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`/cs/projects/${PHONE_FLAT.id}`)
  await page.getByTestId('editor-canvas').waitFor()
  await page.getByRole('button', { name: 'Exportovat', exact: true }).click()
  await page.getByRole('menu').waitFor()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/menu-desktop.png` })
})

test('phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openPhoneFlat(page)
  await page.getByTestId('phone-menu').click()
  await page.getByRole('menu').waitFor()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/menu-phone.png` })
})
