import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

async function openEditorWithSofa(page: Page) {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page
    .getByRole('region', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Add: Sofa', exact: true })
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
  // Other shops are a search away, on a price comparison site.
  await expect(panel.getByTestId('item-compare-prices')).toHaveAttribute(
    'href',
    'https://www.google.com/search?tbm=shop&q=KIVIK+sofa',
  )
  await expect(panel.getByTestId('item-compare-prices')).toHaveAttribute(
    'title',
    'Search for this product on Google Shopping',
  )

  // "Size as the product": the sofa on the plan takes the shop's width and keeps to it.
  const sizeLink = panel.getByTestId('item-size-from-product')
  await expect(panel.getByTestId('item-size-link-note')).toContainText(
    'With the product’s size: 228 × 95 × 85 cm',
  )
  await expect(page.getByTestId('item-resize-handle').first()).toBeVisible()
  await sizeLink.check()
  await expect(panel.getByLabel('Width, cm')).toHaveValue('228')
  await expect(panel.getByLabel('Width, cm')).toHaveAttribute('readonly', '')
  await expect(panel.getByTestId('item-size-held')).toBeVisible()
  await expect(page.getByTestId('item-resize-handle')).toHaveCount(0)
  // The depth is not from the shop: it stays the sofa's own.
  await expect(panel.getByLabel('Depth, cm')).not.toHaveAttribute('readonly')
  // The shop wrote the sides the other way round: one press turns them.
  await panel.getByTestId('item-swap-product-sides').click()
  await expect(panel.getByLabel('Depth, cm')).toHaveValue('228')
  await panel.getByTestId('item-swap-product-sides').click()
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
  await expect(page.getByTestId('shopping-open')).toContainText('Products: 1')
  await page.waitForTimeout(1500)
  await page.reload()
  await expect(page.getByTestId('shopping-open')).toContainText(
    'Products: 1 · €4.50',
  )

  // The sofa can be said to be that product, by choosing it.
  await page.getByRole('button', { name: /Sofa 220 × 95/ }).click()
  const panel = page.getByRole('region', { name: 'Item' })
  await panel
    .getByTestId('item-choose-product')
    .selectOption({ label: 'Light bulbs' })
  await expect(panel.getByTestId('item-product-name')).toHaveText('Light bulbs')
  await panel.getByTestId('item-unlink-product').click()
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
  await expect(page.getByTestId('shopping-open')).toContainText('Products: 1')
})

test('opens the product form and the shopping list from the keyboard, in Czech too', async ({
  page,
}) => {
  await page.goto('/cs/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page
    .getByRole('region', { name: 'Nábytek', exact: true })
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
