import { expect, test } from '../fixtures'
import { accountProject } from '../support/accountProjects'

// `/projects` on a phone (mobile audit, finding 3): a long name is cut, the page never scrolls
// sideways, and every card's menu stays on the screen.
test.use({
  account: 'signed-in',
  accountProjects: [
    [
      accountProject(
        '6c1d2e3f-4051-4b6c-9d7e-8f9a0b1c2d3e',
        'Mum’s new-build in Brno-Královo Pole, the flat on the third floor',
      ),
      accountProject('5b0c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c2d', 'Karlín flat'),
    ],
    { scope: 'test' },
  ],
})

test('a long project name never widens the page', async ({ page }) => {
  // The narrowest phone of the audit: there the page scrolled 22 px sideways.
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/projects')
  const long = page.getByRole('link', { name: /Mum’s new-build/ })
  await expect(long).toBeVisible()
  const width = await page.evaluate(() => window.innerWidth)
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
  // Each card's "⋯" is on the screen.
  const menus = page.locator('[data-project] button[aria-haspopup="menu"]')
  await expect(menus).toHaveCount(2)
  for (const menu of await menus.all()) {
    const box = await menu.boundingBox()
    if (!box) throw new Error('no menu button')
    expect(box.x + box.width).toBeLessThanOrEqual(width)
  }
})

test('the header: the logo and the tools on one row, the links under them', async ({
  page,
}) => {
  await page.goto('/projects')
  const header = page.getByRole('banner')
  const logo = header.getByRole('link', { name: 'moveinly' })
  const account = header.getByRole('link', { name: 'ann@example.com' })
  const catalogue = header.getByRole('link', { name: 'Catalogue' })
  await expect(account).toBeVisible()
  const [logoBox, accountBox, catalogueBox] = await Promise.all([
    logo.boundingBox(),
    account.boundingBox(),
    catalogue.boundingBox(),
  ])
  if (!logoBox || !accountBox || !catalogueBox) throw new Error('no box')
  const middle = (box: { y: number; height: number }) => box.y + box.height / 2
  expect(Math.abs(middle(accountBox) - middle(logoBox))).toBeLessThan(4)
  expect(catalogueBox.y).toBeGreaterThan(logoBox.y + logoBox.height)
  // The account's icon is at least 24 px (finding 6).
  expect(accountBox.width).toBeGreaterThanOrEqual(24)
  expect(accountBox.height).toBeGreaterThanOrEqual(24)
})
