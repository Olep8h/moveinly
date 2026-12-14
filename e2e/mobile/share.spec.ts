import { expect, test } from '../fixtures'
import { takeProjects } from '../support/accountProjects'
import { PHONE_FLAT, openPhoneFlat } from '../support/phoneFlat'
import type { Page } from '@playwright/test'

// The phone's line (answer 5 of docs/plans/2026-12-12-mobile.md): "Send link" for a project the
// account has; "Save to your account" first for one only in this browser. No e-mail anywhere.
test.use({ account: 'signed-in' })

/** Stands in for the share sheet or the clipboard: what was sent to it is kept on `window`. */
async function stubSharing(page: Page, method: 'share' | 'clipboard') {
  await page.addInitScript((kind) => {
    const sent: unknown[] = []
    Object.assign(window, { __sent: sent })
    if (kind === 'share') {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: (data: unknown) => {
          sent.push(data)
          return Promise.resolve()
        },
      })
      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: () => true,
      })
    } else {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: undefined,
      })
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: (text: string) => {
            sent.push(text)
            return Promise.resolve()
          },
        },
      })
    }
  }, method)
}

const sentOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { __sent: unknown[] }).__sent)

test.describe('a project the account has', () => {
  test.use({ accountProjects: [PHONE_FLAT] })

  test('"Send link" shares its address through the share sheet', async ({
    page,
  }) => {
    await stubSharing(page, 'share')
    await openPhoneFlat(page)
    const line = page.getByTestId('phone-line')
    await expect(
      line.getByText('The full editor is easier on a computer or tablet.'),
    ).toBeVisible()
    await line.getByRole('button', { name: 'Send link' }).click()
    await expect
      .poll(() => sentOf(page))
      .toEqual([
        {
          title: 'Karlín flat',
          text: 'My moveinly project. Open it on a computer or tablet and sign in with the same account.',
          url: new URL(`/projects/${PHONE_FLAT.id}`, page.url()).href,
        },
      ])
  })

  test('without a share sheet, the link is copied and the line says so', async ({
    page,
  }) => {
    await stubSharing(page, 'clipboard')
    await openPhoneFlat(page)
    const line = page.getByTestId('phone-line')
    await line.getByRole('button', { name: 'Send link' }).click()
    await expect(line.getByRole('status')).toHaveText(
      'Link copied. Open it on a computer or tablet and sign in with the same account.',
    )
    expect(await sentOf(page)).toEqual([
      new URL(`/projects/${PHONE_FLAT.id}`, page.url()).href,
    ])
  })

  test('the line can be closed for the visit', async ({ page }) => {
    await openPhoneFlat(page)
    const line = page.getByTestId('phone-line')
    await line.getByRole('button', { name: 'Hide this note' }).click()
    await expect(line).toBeHidden()
    await page.reload()
    await page.locator('canvas').first().waitFor()
    await expect(page.getByTestId('phone-line')).toBeHidden()
  })
})

test('a project only in this browser is saved to the account first, then its link is offered', async ({
  page,
}) => {
  await stubSharing(page, 'clipboard')
  // Ann has no projects in her account: the editor makes her first one, here only.
  await page.goto('/editor')
  await page.locator('canvas').first().waitFor({ timeout: 20_000 })
  const line = page.getByTestId('phone-line')
  await expect(
    line.getByText(/This project is only in this browser so far/),
  ).toBeVisible()
  await expect(line.getByRole('button', { name: 'Send link' })).toHaveCount(0)

  await takeProjects(page)
  await line.getByRole('button', { name: 'Save to your account' }).click()
  await expect(line.getByRole('status')).toHaveText(
    'Saved to your account. Now you can send the link.',
  )
  await line.getByRole('button', { name: 'Send link' }).click()
  await expect(line.getByRole('status')).toHaveText(/^Link copied\./)
  const [url] = (await sentOf(page)) as string[]
  expect(url).toMatch(/\/projects\/[0-9a-f-]{36}$/)
})

test('a failed save says so and offers no link', async ({ page }) => {
  await page.goto('/editor')
  await page.locator('canvas').first().waitFor({ timeout: 20_000 })
  const line = page.getByTestId('phone-line')
  // The stand-in account takes no writes (as when the server cannot be reached).
  await line.getByRole('button', { name: 'Save to your account' }).click()
  await expect(line.getByRole('status')).toHaveText(
    'Your account could not be reached. Try again in a moment.',
  )
  await expect(line.getByRole('button', { name: 'Send link' })).toHaveCount(0)
})

test('once the editor has sent the project by itself, the line offers its link', async ({
  page,
}) => {
  await takeProjects(page)
  await page.goto('/editor')
  await page.locator('canvas').first().waitFor({ timeout: 20_000 })
  const line = page.getByTestId('phone-line')
  await expect(
    line.getByText(/This project is only in this browser so far/),
  ).toBeVisible()
  // A new name is stored and goes on to the account, as every save does.
  const name = page.getByRole('textbox', { name: 'Project name' })
  await name.fill('Karlín')
  await name.press('Enter')
  await expect(line.getByRole('button', { name: 'Send link' })).toBeVisible()
  await expect(line.getByText(/only in this browser/)).toHaveCount(0)
})
