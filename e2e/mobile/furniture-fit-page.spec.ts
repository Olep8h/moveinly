import { expect, test } from '../fixtures'
import { comesAlive } from '../support/visit'

// Run by the phone projects only: the button at the bottom of `/cs/vejde-se-nabytek`.
test('the button at the bottom leads to a new account, away beside the sofa and the invitation', async ({
  page,
}) => {
  await page.goto('/cs/vejde-se-nabytek')
  await comesAlive(page)
  const button = page.getByRole('link', { name: 'Nakreslit svůj byt' })
  await expect(
    page.getByRole('button', { name: /^Pohovka široká 200 cm/ }),
  ).toBeInViewport()
  await expect(button).toBeHidden()

  await page
    .getByRole('heading', { name: 'Tři příklady' })
    .scrollIntoViewIfNeeded()
  await expect(button).toBeInViewport({ ratio: 1 })

  const signUp = page.getByRole('link', { name: 'Založit účet zdarma' })
  await signUp.scrollIntoViewIfNeeded()
  await expect(signUp).toBeInViewport({ ratio: 1 })
  await expect(button).toBeHidden()

  await page
    .getByRole('heading', { name: 'Tři příklady' })
    .scrollIntoViewIfNeeded()
  await button.click()
  await expect(page).toHaveURL(
    /\/cs\/account\?mode=sign-up&next=%2Fprojects%2Fnew$/,
  )
})

test('nothing is wider than the screen, the tables open too', async ({
  page,
}) => {
  await page.goto('/cs/vejde-se-nabytek')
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
