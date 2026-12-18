import { expect, test } from '../fixtures'
import { comesAlive } from '../support/visit'

// Run by the phone projects only: the button at the bottom of `/cs/navrh-interieru-online`.
test('the button at the bottom leads to a new account, away beside the trial and the invitation', async ({
  page,
}) => {
  await page.goto('/cs/navrh-interieru-online')
  await comesAlive(page)
  const button = page.getByTestId('draw-mine-bar').getByRole('link', {
    name: 'Začít návrh',
  })
  await expect(
    page.getByRole('region', { name: 'Začněte stylem' }),
  ).toBeInViewport()
  await expect(button).toBeHidden()

  const later = page.getByRole('heading', {
    name: 'Návrh interiéru s AI: co umí a co ne',
  })
  await later.scrollIntoViewIfNeeded()
  await expect(button).toBeInViewport({ ratio: 1 })

  const signUp = page.getByRole('link', { name: 'Založit účet zdarma' })
  await signUp.scrollIntoViewIfNeeded()
  await expect(signUp).toBeInViewport({ ratio: 1 })
  await expect(button).toBeHidden()

  await later.scrollIntoViewIfNeeded()
  await button.click()
  await expect(page).toHaveURL(
    /\/cs\/account\?mode=sign-up&next=%2Fprojects%2Fnew$/,
  )
})

test('nothing is wider than the screen, the folds open too', async ({
  page,
}) => {
  await page.goto('/cs/navrh-interieru-online')
  await page.evaluate(() => {
    for (const fold of document.querySelectorAll('details')) fold.open = true
  })
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBe(0)
})
