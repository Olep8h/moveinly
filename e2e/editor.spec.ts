import { expect, test } from './fixtures'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

test('home page links to the editor', async ({ page }) => {
  await page.goto('/')
  // A click that lands while the page is still starting up can be lost: try until it takes.
  // A first project is made on the spot and opened.
  await expect(async () => {
    await page.getByRole('link', { name: 'Start planning' }).click()
    await expect(page).toHaveURL(/\/projects\/[\w-]+$/, { timeout: 2000 })
  }).toPass()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Plan editor',
  )
})

test('editor shows the canvas and zooms with the buttons', async ({ page }) => {
  await page.goto('/editor')
  const scaleLabel = page.getByTestId('scale-bar-label')

  await expect(
    page.getByRole('application', { name: 'Floor plan canvas' }),
  ).toBeVisible()
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(scaleLabel).toHaveText('1 m')

  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(scaleLabel).toHaveText('50 cm')

  await page.getByRole('button', { name: 'Show the whole plan' }).click()
  await expect(scaleLabel).toHaveText('1 m')

  await page.getByRole('button', { name: 'Zoom out' }).click()
  await page.getByRole('button', { name: 'Zoom out' }).click()
  await page.getByRole('button', { name: 'Zoom out' }).click()
  await expect(scaleLabel).toHaveText('2 m')
})

test('editor zooms with the mouse wheel and the keyboard', async ({ page }) => {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  const scaleLabel = page.getByTestId('scale-bar-label')
  await expect(page.locator('canvas').first()).toBeVisible()

  await canvas.hover()
  await page.mouse.wheel(0, -300)
  await expect(scaleLabel).toHaveText('50 cm')

  await canvas.focus()
  await page.keyboard.press('0')
  await expect(scaleLabel).toHaveText('1 m')
  await page.keyboard.press('+')
  await expect(scaleLabel).toHaveText('50 cm')
})

test('editor is available in Czech', async ({ page }) => {
  await page.goto('/cs/editor')
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
  await expect(
    page.getByRole('application', { name: 'Plátno s půdorysem' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Přiblížit' })).toBeVisible()
})
