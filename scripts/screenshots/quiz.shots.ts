// The quiz's screens on a desktop and on a phone, into QUIZ_SHOTS_OUT (not part of the e2e suite).
import { photoById } from '#/domain'
import { expect, test } from '../../e2e/fixtures'
import type { Page } from '@playwright/test'

const OUT = process.env.QUIZ_SHOTS_OUT ?? 'test-results/quiz'

/** Picks the photos of these styles, each in as many rounds as said. */
async function rounds(page: Page, counts: Record<string, number>) {
  const left = { ...counts }
  for (let round = 1; round <= 9; round++) {
    await expect(page.getByRole('status')).toContainText(`Round ${round} of 9`)
    let picked = 0
    for (const photo of await page.locator('fieldset img').all()) {
      const src = (await photo.getAttribute('src')) ?? ''
      const id = src.replace('/quiz/', '').replace(/-\d+\.webp$/, '')
      const style = photoById(id)?.style ?? ''
      if (!left[style]) continue
      left[style] -= 1
      await page
        .locator('label', { has: page.locator(`img[src="${src}"]`) })
        .getByRole('checkbox')
        .check()
      picked += 1
    }
    if (round === 1) await page.waitForTimeout(400)
    await page
      .getByRole('button', { name: picked ? 'Next' : 'None of these' })
      .click()
  }
}

for (const [name, width, height] of [
  ['desktop', 1280, 860],
  ['phone', 375, 740],
] as const)
  test(name, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const shot = async (step: string) => {
      await page.evaluate(() =>
        Promise.all([...document.images].map((image) => image.decode())),
      )
      await page.screenshot({
        path: `${OUT}/${name}-${step}.png`,
        fullPage: true,
      })
    }
    await page.goto('/style')
    await expect(async () => {
      await page.getByRole('button', { name: 'Start' }).click()
      await expect(page.getByRole('status')).toContainText('Round 1', {
        timeout: 2000,
      })
    }).toPass()
    await page.getByRole('checkbox').first().check()
    await shot('1-round')
    await page.getByRole('checkbox').first().uncheck()
    await rounds(page, { industrial: 3, scandinavian: 3, modern: 1 })
    await expect(page.getByRole('radio')).toHaveCount(2)
    await page.getByRole('radio').first().check()
    await shot('2-two')
    for (;;) {
      await page.getByRole('button', { name: 'Next' }).click()
      const radio = page.getByRole('radio').first()
      if (!(await radio.isVisible())) break
      await radio.check()
    }
    await page.getByRole('checkbox', { name: 'Dark' }).check()
    await shot('3-colours')
    await page.getByRole('button', { name: 'Next' }).click()
    await page.getByRole('checkbox', { name: 'metal' }).check()
    await page.getByRole('checkbox', { name: 'leather' }).check()
    await shot('4-materials')
    await page.getByRole('button', { name: 'See my style' }).click()
    await page.getByRole('button', { name: 'More: Modern' }).click()
    await shot('5-result')
  })
