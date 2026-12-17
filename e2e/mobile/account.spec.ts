import { expect, test } from '../fixtures'

// `/account` on a phone: the sign-in form fits, its fields are 16 px (no zoom on focus in iOS
// Safari), and the header is one row (the owner, 2026-12-17).
test('the sign-in form fits a phone', async ({ page }) => {
  await page.goto('/account')
  const email = page.getByLabel('E-mail')
  await expect(email).toBeVisible()
  const fontSize = await email.evaluate((input) =>
    parseFloat(getComputedStyle(input).fontSize),
  )
  expect(fontSize).toBeGreaterThanOrEqual(16)
  const signIn = page.getByRole('button', { name: 'Sign in' }).first()
  await expect(signIn).toBeVisible()
  const width = await page.evaluate(() => window.innerWidth)
  const box = await signIn.boundingBox()
  if (!box) throw new Error('no button')
  expect(box.x + box.width).toBeLessThanOrEqual(width)
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
  // The header: "Projects" beside the logo, not under it.
  const header = page.getByRole('banner')
  const logo = await header
    .getByRole('link', { name: 'moveinly' })
    .boundingBox()
  const projects = await header
    .getByRole('link', { name: 'Projects' })
    .boundingBox()
  if (!logo || !projects) throw new Error('no header')
  expect(projects.y).toBeLessThan(logo.y + logo.height)
  expect(projects.x).toBeGreaterThanOrEqual(logo.x + logo.width)
})
