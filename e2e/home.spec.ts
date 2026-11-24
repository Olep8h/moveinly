import { expect, test } from './fixtures'

test('home page renders in English by default', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Plan your new home before you move in',
  )
})

test('home page renders in Czech under /cs', async ({ page }) => {
  await page.goto('/cs')
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Naplánujte si nový domov ještě před nastěhováním',
  )
})

test('locale switcher navigates between locales', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Čeština' }).click()
  await expect(page).toHaveURL(/\/cs\/?$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
  await page.getByRole('link', { name: 'English' }).click()
  await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/?$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('home page leads to the style quiz', async ({ page }) => {
  await page.goto('/')
  const link = page.getByRole('link', { name: 'Take the style quiz' })
  await expect(link).toBeVisible()
  expect(await link.getAttribute('href')).toBe('/style')
})

test('home page leads to the style quiz in Czech', async ({ page }) => {
  await page.goto('/cs')
  const link = page.getByRole('link', { name: 'Udělejte kvíz stylu' })
  await expect(link).toBeVisible()
  expect(await link.getAttribute('href')).toBe('/cs/style')
})
