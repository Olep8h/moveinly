import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

/** The rounds of four photos. */
export const ROUNDS = 9

/** Opens the quiz and starts it, once the page has come to life. */
export async function startQuiz(page: Page) {
  await page.goto('/style')
  await expect(async () => {
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await expect(page.getByRole('status')).toContainText(
      `Round 1 of ${ROUNDS}`,
      { timeout: 2000 },
    )
  }).toPass()
}

/**
 * Picks the first photo of every round from `from` on, then goes through the screens after them. The
 * photos stand in a random order, so a round of two may or may not be asked: what is shown decides.
 */
export async function pickThrough(page: Page, from = 1) {
  const status = page.getByRole('status')
  const next = page.getByRole('button', { name: 'Next' })
  for (let round = from; round <= ROUNDS; round++) {
    await expect(status).toContainText(`Round ${round} of ${ROUNDS}`)
    await page.getByRole('checkbox').first().check()
    await next.click()
  }
  for (const label of ['It is close', 'One more to be sure']) {
    await expect(status).not.toContainText('Round')
    if ((await status.textContent()) !== label) break
    await page.getByRole('radio').first().check()
    await next.click()
    await expect(status).not.toHaveText(label)
  }
  await expect(status).toHaveText('Colours')
  await page.getByRole('checkbox', { name: 'Light' }).check()
  await next.click()
  await expect(status).toHaveText('Materials')
  await page.getByRole('checkbox', { name: 'stone' }).check()
  await page.getByRole('button', { name: 'See my style' }).click()
}
