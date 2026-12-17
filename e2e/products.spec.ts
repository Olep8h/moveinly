import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

/** The partner programs' link templates the app runs with (the Worker variable in `wrangler.jsonc`). */
function partnerTemplates(): Record<string, string> {
  const config = readFileSync(
    new URL('../wrangler.jsonc', import.meta.url),
    'utf8',
  )
  const value = /"EHUB_DEEPLINKS":\s*("(?:[^"\\]|\\.)*")/.exec(config)?.[1]
  if (value === undefined)
    throw new Error('no EHUB_DEEPLINKS in wrangler.jsonc')
  return JSON.parse(JSON.parse(value) as string) as Record<string, string>
}

async function openEditorWithSofa(page: Page) {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Sofa', exact: true })
    .click()
  return page.getByRole('region', { name: 'Item' })
}

/** The product form, as a dialog. */
const form = (page: Page) => page.getByRole('dialog', { name: /product/i })
const list = (page: Page) => page.getByRole('dialog', { name: 'Shopping list' })

test('adds a product to a piece of furniture and finds it in the shopping list', async ({
  page,
}) => {
  const panel = await openEditorWithSofa(page)
  await panel.getByTestId('item-add-product').click()

  // Nothing to save yet: the form says what is missing.
  await form(page).getByTestId('product-submit').click()
  await expect(form(page).getByText('Give the product a name.')).toBeVisible()

  await form(page)
    .getByLabel('Link to the shop')
    .fill('https://shop.example/kivik')
  await form(page).getByLabel('Name').fill('KIVIK sofa')
  await form(page).getByLabel('Price').fill('12 999,90')
  await form(page).getByLabel('Currency').selectOption('CZK')
  await form(page).getByLabel('Shop', { exact: true }).fill('Shop Example')
  await form(page).getByLabel('Width').fill('228')
  await form(page).getByTestId('product-submit').click()
  await expect(form(page)).toBeHidden()

  await expect(panel.getByTestId('item-product-name')).toHaveText('KIVIK sofa')
  await expect(panel.getByText('CZK 12,999.90 · Shop Example')).toBeVisible()
  await expect(
    panel.getByRole('link', { name: 'Open in the shop' }),
  ).toHaveAttribute('href', 'https://shop.example/kivik')
  // Other shops are a search away, on a price comparison site: under ⋯ by the product.
  await panel
    .getByRole('button', { name: 'More actions for the product' })
    .click()
  const compare = page.getByRole('menuitem', { name: 'Compare prices' })
  await expect(compare).toHaveAttribute(
    'href',
    'https://www.google.com/search?tbm=shop&q=KIVIK+sofa',
  )
  await expect(compare).toHaveAttribute(
    'title',
    'Search for this product on Google Shopping',
  )
  await page.keyboard.press('Escape')

  // "Size as the product": the sofa on the plan takes the shop's width and keeps to it.
  const sizeLink = panel.getByTestId('item-size-from-product')
  await expect(panel.getByTestId('item-size-link-note')).toContainText(
    'With the product’s size: 228 × 95 × 85 cm',
  )
  await expect(page.getByTestId('item-resize-handle').first()).toBeVisible()
  await sizeLink.check()
  await expect(panel.getByLabel('Width, cm')).toHaveValue('228')
  await expect(panel.getByLabel('Width, cm')).toHaveAttribute('readonly', '')
  // The field says why it cannot be typed: to a screen reader, and as its tooltip.
  await expect(panel.getByLabel('Width, cm')).toHaveAccessibleDescription(
    /This size follows the product/,
  )
  await expect(page.getByTestId('item-resize-handle')).toHaveCount(0)
  // The depth is not from the shop: it stays the sofa's own.
  await expect(panel.getByLabel('Depth, cm')).not.toHaveAttribute('readonly')
  // The shop wrote the sides the other way round: one choice under ⋯ turns them.
  const productMenu = panel.getByTestId('item-product-menu')
  await productMenu.click()
  await page.getByTestId('item-swap-product-sides').click()
  await expect(panel.getByLabel('Depth, cm')).toHaveValue('228')
  await productMenu.click()
  await page.getByTestId('item-swap-product-sides').click()
  await expect(panel.getByLabel('Width, cm')).toHaveValue('228')
  // Switched off, the sofa keeps the size and is free again.
  await sizeLink.uncheck()
  await expect(panel.getByLabel('Width, cm')).not.toHaveAttribute('readonly')
  await expect(page.getByTestId('item-resize-handle').first()).toBeVisible()
  await sizeLink.check()

  // A copy of the sofa is the same product once more.
  await panel.getByRole('button', { name: 'Duplicate' }).click()
  await page.getByTestId('shopping-open').click()
  const row = list(page).getByTestId('shopping-row')
  await expect(row).toHaveCount(1)
  await expect(row).toContainText('KIVIK sofa')
  await expect(row).toContainText('On the plan: 2')
  await expect(row).toContainText('CZK 25,999.80')
  await expect(list(page).getByTestId('budget')).toContainText('CZK 25,999.80')

  await row.getByRole('checkbox', { name: 'Bought: KIVIK sofa' }).check()
  await expect(list(page).getByTestId('budget')).toContainText(
    'of which bought: CZK 25,999.80',
  )
})

test('keeps products with the project, and lets them be changed and removed', async ({
  page,
}) => {
  await openEditorWithSofa(page)
  // Something that is not on the plan, added from the list. Opened from the keyboard.
  await page.getByTestId('shopping-open').focus()
  await page.keyboard.press('Enter')
  await expect(list(page).getByText('No products yet.')).toBeVisible()
  await list(page).getByTestId('shopping-add').click()
  await form(page).getByLabel('Name').fill('Light bulbs')
  await form(page).getByLabel('Price').fill('4.5')
  await form(page).getByLabel('Currency').selectOption('EUR')
  await form(page).getByTestId('product-submit').click()
  await expect(list(page).getByTestId('shopping-row')).toContainText(
    'Not on the plan',
  )
  await expect(list(page).getByTestId('budget')).toContainText('€4.50')
  await page.keyboard.press('Escape')

  // Saved with the project: still there after a reload.
  // The list is closed, and the keyboard is back on the button that opened it.
  await expect(page.getByTestId('shopping-open')).toBeFocused()
  await expect(page.getByTestId('shopping-open')).toHaveAccessibleName(
    'Shopping list €4.50',
  )
  await page.waitForTimeout(1500)
  await page.reload()
  await expect(page.getByTestId('shopping-open')).toHaveAccessibleName(
    'Shopping list €4.50',
  )

  // The sofa can be said to be that product, by choosing it.
  const project = await showLeftTab(page, 'Project')
  await project.getByRole('button', { name: /Sofa 220 × 95/ }).click()
  const panel = page.getByRole('region', { name: 'Item' })
  await panel
    .getByTestId('item-choose-product')
    .selectOption({ label: 'Light bulbs' })
  await expect(panel.getByTestId('item-product-name')).toHaveText('Light bulbs')
  await panel.getByTestId('item-product-menu').click()
  await page.getByTestId('item-unlink-product').click()
  await expect(panel.getByTestId('item-add-product')).toBeVisible()

  // Changed, then removed.
  await page.getByTestId('shopping-open').click()
  await list(page).getByRole('button', { name: 'Edit Light bulbs' }).focus()
  await page.keyboard.press('Enter')
  await form(page).getByLabel('Price').fill('six')
  await form(page).getByTestId('product-submit').click()
  await expect(form(page).getByText(/Type the price as a number/)).toBeVisible()
  await form(page).getByLabel('Price').fill('6')
  await form(page).getByTestId('product-submit').click()
  await expect(list(page).getByTestId('budget')).toContainText('€6')
  // The form is gone, the list is still there, and the keyboard is back on the button that opened the form.
  await expect(form(page)).toBeHidden()
  await expect(
    list(page).getByRole('button', { name: 'Edit Light bulbs' }),
  ).toBeFocused()
  await list(page)
    .getByRole('button', { name: 'Remove Light bulbs from the list' })
    .click()
  await expect(list(page).getByText('No products yet.')).toBeVisible()
  // One step back brings it back.
  await page.keyboard.press('Escape')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.getByTestId('shopping-open')).toHaveAccessibleName(
    'Shopping list €6',
  )
})

test('opens the product form and the shopping list from the keyboard, in Czech too', async ({
  page,
}) => {
  await page.goto('/cs/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page
    .getByRole('tabpanel', { name: 'Nábytek', exact: true })
    .getByRole('button', { name: /Pohovka/ })
    .first()
    .click()
  await page.getByRole('application').focus()
  await page.keyboard.press('b')
  const dialog = page.getByRole('dialog', { name: 'Přidat zboží' })
  await expect(dialog).toBeVisible()
  // A link that is no link is said so, without asking any shop.
  await dialog.getByLabel('Odkaz do obchodu').fill('https://shop.invalid/x')
  await dialog.getByRole('button', { name: 'Načíst ze stránky' }).click()
  await expect(dialog.getByTestId('product-lookup-status')).toHaveText(
    /Tohle není odkaz na stránku/,
  )
  await dialog.getByLabel('Název').fill('Pohovka KIVIK')
  await dialog.getByLabel('Cena').fill('12999')
  await dialog.getByTestId('product-submit').click()
  await expect(dialog).toBeHidden()

  await page.getByRole('application').focus()
  await page.keyboard.press('Shift+B')
  const shopping = page.getByRole('dialog', { name: 'Nákupní seznam' })
  await expect(shopping.getByTestId('budget')).toContainText(/12\s999\sKč/)
})

test('a product from a partner shop is marked, and its link goes through the program', async ({
  page,
}) => {
  const url = 'https://www.bonami.cz/p/kivik-sofa'
  const href = partnerTemplates()['bonami-cz'].replace(
    '{url}',
    encodeURIComponent(url),
  )
  const panel = await openEditorWithSofa(page)
  await panel.getByTestId('item-add-product').click()
  await form(page).getByLabel('Link to the shop').fill(url)
  await form(page).getByLabel('Name').fill('KIVIK sofa')
  await form(page).getByTestId('product-submit').click()
  await expect(form(page)).toBeHidden()

  // In the item's block: the shop's link, marked as a partner link.
  const shop = panel.getByRole('link', { name: /Open in the shop/ })
  await expect(shop).toContainText('Partner link')
  await expect(shop).toHaveAttribute('href', href)
  await expect(shop).toHaveAttribute('rel', 'sponsored noopener noreferrer')

  // In the shopping list: the same link, and the mark beside the product.
  await page.getByTestId('shopping-open').click()
  const row = list(page).getByTestId('shopping-row')
  await expect(row).toContainText('Partner link')
  const name = row.getByRole('link', { name: 'KIVIK sofa' })
  await expect(name).toHaveAttribute('href', href)
  await expect(name).toHaveAttribute('rel', 'sponsored noopener noreferrer')
})

test('the shopping list is large, and only its list scrolls: the title and Close stay', async ({
  page,
}) => {
  for (const [width, height] of [
    [1280, 800],
    [1024, 768],
    [820, 1180],
  ]) {
    await page.setViewportSize({ width, height })
    if (width === 1280) await openEditorWithSofa(page)
    // From the keyboard, so that the focus has a button to go back to in every browser.
    await page.getByTestId('shopping-open').focus()
    await page.keyboard.press('Enter')
    const dialog = list(page)
    await expect(dialog).toBeVisible()
    // Measured once its opening zoom is over.
    await expect
      .poll(async () => Math.round((await dialog.boundingBox())?.width ?? 0))
      .toBe(Math.round(Math.min(1100, width * 0.92)))
    const box = await dialog.boundingBox()
    expect(box?.height ?? 0).toBeLessThanOrEqual(height * 0.85 + 1)

    // The dialog itself never scrolls; its list does, both ways.
    const scroller = dialog.getByTestId('shopping-scroll')
    await expect(scroller).toHaveCSS('overflow-x', 'auto')
    await expect(scroller).toHaveCSS('overflow-y', 'auto')
    expect(
      await dialog.evaluate((el) => el.scrollHeight <= el.clientHeight),
    ).toBe(true)
    await scroller.evaluate((el) => el.scrollTo(10_000, 10_000))
    await expect(
      dialog.getByRole('button', { name: 'Close the shopping list' }),
    ).toBeInViewport()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page.getByTestId('shopping-open')).toBeFocused()
  }
})

test('the shopping button opens the list in the 3D view too', async ({
  page,
}) => {
  const panel = await openEditorWithSofa(page)
  await panel.getByTestId('item-add-product').click()
  await form(page).getByLabel('Name').fill('KIVIK sofa')
  await form(page).getByLabel('Price').fill('4.5')
  await form(page).getByLabel('Currency').selectOption('EUR')
  await form(page).getByTestId('product-submit').click()
  await expect(form(page)).toBeHidden()

  await page
    .getByRole('banner')
    .getByRole('button', { name: '3D', exact: true })
    .click()
  const button = page.getByTestId('shopping-open')
  await expect(button).toHaveAccessibleName('Shopping list €4.50')
  // From the keyboard, so that the focus has a button to go back to in every browser.
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(list(page)).toBeVisible()
  await expect(list(page).getByTestId('budget')).toContainText('€4.50')
  await page.keyboard.press('Escape')
  await expect(list(page)).toBeHidden()
  await expect(button).toBeFocused()
})

test('in the 3D view Shift+B opens the list, and a list opened by a click gives the focus back to the cart', async ({
  page,
}) => {
  await openEditorWithSofa(page)
  await page
    .getByRole('banner')
    .getByRole('button', { name: '3D', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: '3D view of the plan' }),
  ).toBeAttached()
  // The button says Shift+B in 3D as well, so the key works there too.
  await page.keyboard.press('Shift+B')
  await expect(list(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(list(page)).toBeHidden()

  // By the mouse: Safari does not focus a clicked button, and with no plan to take the focus
  // it goes back to the cart, not to the page.
  const button = page.getByTestId('shopping-open')
  await button.click()
  await expect(list(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(list(page)).toBeHidden()
  await expect(button).toBeFocused()
})

test.describe('the editor page', () => {
  test('no code comment shows as text in the editor (2026-12-01)', async ({
    page,
  }) => {
    await page.goto('/editor')
    await expect(page.locator('canvas').first()).toBeVisible()
    await expect(page.getByText('only the list scrolls')).toHaveCount(0)
    await expect(page.getByText('Close stay put')).toHaveCount(0)
  })
})

test.describe('the 3D view that comes late', () => {
  // As in view3d.spec.ts: no WebGL for headless Firefox on the GitHub runner. On a Mac it has one.
  test.skip(
    ({ browserName }) =>
      browserName === 'firefox' && Boolean(process.env.GITHUB_ACTIONS),
    'no WebGL for headless Firefox on the CI runner',
  )

  test('leaves the focus where the person moved it', async ({ page }) => {
    await openEditorWithSofa(page)
    // The view's chunk is three.js and more: on a slow connection it comes seconds after the click.
    let letIn = () => {}
    const held = new Promise<void>((resolve) => (letIn = resolve))
    await page.route(/PlanView3D/, async (route) => {
      await held
      await route.continue()
    })
    await page
      .getByRole('banner')
      .getByRole('button', { name: '3D', exact: true })
      .click()
    const button = page.getByTestId('shopping-open')
    await button.focus()
    letIn()
    await expect(page.getByTestId('view3d')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('view3d').locator('canvas')).toBeVisible()
    await expect(button).toBeFocused()
  })

  test('takes the focus when nothing else has', async ({ page }) => {
    await openEditorWithSofa(page)
    await page
      .getByRole('banner')
      .getByRole('button', { name: '3D', exact: true })
      .click()
    await expect(page.getByTestId('view3d')).toBeFocused({ timeout: 15_000 })
  })
})
