import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

async function openEditor(page: Page) {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(page).toHaveURL(/\/projects\//)
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  return {
    canvas,
    originX: box.x + box.width / 2,
    originY: box.y + box.height / 2,
  }
}

/** A 4 x 3 m room around the middle of the canvas, with a sofa (220 x 95 cm) in its middle. */
async function roomWithSofa(page: Page) {
  const editor = await openEditor(page)
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(editor.originX - 200, editor.originY - 150)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 200, editor.originY + 150, {
    steps: 5,
  })
  await page.mouse.up()
  await addFromCatalogue(page, 'Sofa')
  const panel = page.getByRole('region', { name: 'Item' })
  await expect(panel.getByLabel('Name')).toHaveValue('Sofa')
  return { ...editor, panel }
}

async function addFromCatalogue(page: Page, name: string) {
  const furniture = await showLeftTab(page, 'Furniture')
  await furniture.getByRole('button', { name, exact: true }).click()
}

/** Gives the selected item a product by the form. */
async function addProduct(page: Page, name: string) {
  await page
    .getByRole('region', { name: 'Item' })
    .getByTestId('item-add-product')
    .click()
  const form = page.getByRole('dialog', { name: /product/i })
  await form.getByLabel('Name').fill(name)
  await form.getByTestId('product-submit').click()
  await expect(form).toBeHidden()
}

const placed = async (page: Page) =>
  (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Furniture on the plan',
  })

async function top(locator: ReturnType<Page['locator']>) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('not on the page')
  return box.y
}

test('the item card shows the product right after the sizes, and its actions as named icons', async ({
  page,
  browserName,
}) => {
  const { panel, canvas } = await roomWithSofa(page)
  await addProduct(page, 'KIVIK sofa')

  // Name and sizes, then the product, then turn and colour, then the position.
  const product = panel.getByRole('region', { name: 'Product' })
  const position = panel.getByRole('region', { name: 'Position' })
  expect(await top(panel.getByLabel('Height, cm'))).toBeLessThan(
    await top(product),
  )
  expect(await top(product)).toBeLessThan(
    await top(panel.getByLabel('Rotation, °')),
  )
  expect(await top(panel.getByLabel('Rotation, °'))).toBeLessThan(
    await top(position),
  )
  // The rows they replace are gone.
  await expect(
    panel.getByRole('button', { name: 'Put on the floor' }),
  ).toHaveCount(0)
  await expect(panel.getByTestId('item-size-held')).toHaveCount(0)

  // Each action is a button with a name, and its name and key in the tooltip on hover.
  const keys = [
    ['Duplicate', 'Ctrl+D'],
    ['Rotate 90°', 'Shift+E'],
    ['Lock', 'L'],
  ] as const
  /** The tooltip of one action (the one before may still be fading out). */
  const tooltipOf = (name: string) =>
    page.getByRole('tooltip').filter({ hasText: name })
  for (const [name, key] of keys) {
    const button = panel.getByRole('button', { name, exact: true })
    await expect(button).toBeVisible()
    await button.hover()
    await expect(tooltipOf(name).locator('kbd')).toHaveText(key)
    // Away, so the next one opens (the open tooltip stays while the pointer goes towards it).
    await page.mouse.move(10, 700, { steps: 10 })
    await expect(page.getByRole('tooltip')).toHaveCount(0)
  }
  // And on keyboard focus: Tab from Lock to Delete.
  await panel.getByRole('button', { name: 'Lock', exact: true }).focus()
  // Safari moves to buttons with Option+Tab: Tab alone skips them (a setting of macOS).
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
  const deleteButton = panel.getByRole('button', {
    name: 'Delete',
    exact: true,
  })
  await expect(deleteButton).toBeFocused()
  await expect(deleteButton).toHaveAttribute(
    'aria-keyshortcuts',
    'Delete Backspace',
  )
  await expect(tooltipOf('Delete').locator('kbd')).toHaveText(/^(Del|⌫)$/)

  await panel.getByRole('button', { name: 'Rotate 90°', exact: true }).click()
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('90')
  await panel.getByRole('button', { name: 'Duplicate', exact: true }).click()
  await expect(
    (await placed(page)).getByRole('button', { name: /^Sofa/ }),
  ).toHaveCount(2)

  // Locked, Delete stays in reach and says why it does nothing.
  await panel.getByRole('button', { name: 'Lock', exact: true }).click()
  const unlock = panel.getByRole('button', { name: 'Unlock', exact: true })
  // The click closed the tooltip: away and back.
  await page.mouse.move(10, 700, { steps: 10 })
  await unlock.hover()
  await expect(tooltipOf('Unlock').locator('kbd')).toHaveText('L')
  const remove = panel.getByRole('button', { name: 'Delete', exact: true })
  await expect(remove).toHaveAttribute('aria-disabled', 'true')
  await remove.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/This is locked/)).toBeVisible()
  await unlock.click()
  await remove.click()
  await expect(
    (await placed(page)).getByRole('button', { name: /^Sofa/ }),
  ).toHaveCount(1)
  await expect(canvas).toBeFocused()
})

test('"More" is in view on a 1280 x 800 screen, also with a product', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const { panel } = await roomWithSofa(page)
  await addProduct(page, 'KIVIK sofa')
  await expect(panel.getByTestId('align-distance-left')).toBeVisible()
  await expect(
    panel.getByRole('button', { name: 'More', exact: true }),
  ).toBeInViewport({ ratio: 1 })
})

test("Tab walks the position block: the centring buttons, then each wall's button and its distance", async ({
  page,
  browserName,
}) => {
  const { panel } = await roomWithSofa(page)
  // Safari moves to buttons with Option+Tab: Tab alone skips them (a setting of macOS).
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  const order = [
    'align-centre-x',
    'align-centre-y',
    'align-flush-left',
    'align-distance-left',
    'align-flush-right',
    'align-distance-right',
    'align-flush-top',
    'align-distance-top',
    'align-flush-bottom',
    'align-distance-bottom',
  ]
  await panel.getByTestId(order[0]).focus()
  for (const [index, testId] of order.entries()) {
    if (index > 0) await page.keyboard.press(tab)
    await expect(panel.getByTestId(testId)).toBeFocused()
  }
})

test('"More" folds the rare fields away, says what is unusual, and stays as it was left', async ({
  page,
}) => {
  const { panel } = await roomWithSofa(page)
  const more = panel.getByRole('button', { name: 'More', exact: true })
  await expect(more).toHaveAttribute('aria-expanded', 'false')
  const controlled = await more.getAttribute('aria-controls')
  await expect(page.locator(`[id="${controlled}"]`)).toBeHidden()
  await expect(panel.getByLabel('Above floor, cm')).toBeHidden()

  // Opened from the keyboard.
  await more.focus()
  await page.keyboard.press('Enter')
  await expect(more).toHaveAttribute('aria-expanded', 'true')
  for (const label of ['Above floor, cm', 'Free under it, cm'])
    await expect(panel.getByLabel(label)).toBeVisible()
  await expect(panel.getByRole('group', { name: 'Shape' })).toBeVisible()
  await expect(panel.getByLabel('Line up with')).toHaveCount(0)
  await expect(panel.getByLabel('Do not warn about this item')).toBeVisible()
  await expect(
    panel.getByRole('button', { name: 'Stand on what is under it' }),
  ).toBeVisible()

  // Raised, then folded: the title line says so.
  await panel.getByLabel('Above floor, cm').fill('75')
  await panel.getByLabel('Above floor, cm').press('Enter')
  await more.click()
  await expect(more).toHaveAttribute('aria-expanded', 'false')
  await expect(panel.getByTestId('item-more-summary')).toHaveText(
    'Above floor 75 cm',
  )
  await expect(more).toHaveAccessibleDescription('Above floor 75 cm')

  // Open again, it stays open for the next item and after a reload (the visit goes on).
  await more.click()
  await addFromCatalogue(page, 'Armchair')
  await expect(panel.getByLabel('Name')).toHaveValue('Armchair')
  await expect(more).toHaveAttribute('aria-expanded', 'true')
  await expect(panel.getByLabel('Line up with')).toBeVisible()
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  await page.reload()
  await (await placed(page)).getByRole('button', { name: /^Armchair/ }).click()
  await expect(
    page
      .getByRole('region', { name: 'Item' })
      .getByRole('button', { name: 'More', exact: true }),
  ).toHaveAttribute('aria-expanded', 'true')
})

test('the new keys and menu items: Shift+L, and the menu offers what moved out of sight', async ({
  page,
}) => {
  const { panel, canvas, originX, originY } = await roomWithSofa(page)
  await addProduct(page, 'KIVIK sofa')

  // Shift+L locks the rooms, walls, doors and windows, and unlocks them.
  await showLeftTab(page, 'Project')
  const structureLock = page.getByTestId('structure-lock')
  await canvas.focus()
  await page.keyboard.press('Shift+L')
  await expect(structureLock).toHaveText(
    'Unlock rooms, walls, doors and windows',
  )
  await expect(
    panel.getByRole('button', { name: 'Lock', exact: true }),
  ).toBeVisible()
  await page.keyboard.press('Shift+L')
  await expect(structureLock).toHaveText('Lock rooms, walls, doors and windows')

  // "Do not warn about this item" is a tick in the menu.
  const menu = page.getByRole('menu', { name: 'Actions for the selection' })
  await page.mouse.click(originX, originY, { button: 'right' })
  await menu
    .getByRole('menuitemcheckbox', { name: 'Do not warn about this item' })
    .click()
  await panel.getByRole('button', { name: 'More', exact: true }).click()
  await expect(panel.getByLabel('Do not warn about this item')).toBeChecked()

  // Product ›: prices elsewhere, and unlinking.
  await page.mouse.click(originX, originY, { button: 'right' })
  await menu.getByRole('menuitem', { name: 'Product', exact: true }).click()
  await expect(
    page.getByRole('menuitem', { name: 'Compare prices' }),
  ).toHaveAttribute(
    'href',
    'https://www.google.com/search?tbm=shop&q=KIVIK+sofa',
  )
  await page.getByRole('menuitem', { name: 'Unlink' }).click()
  await expect(panel.getByTestId('item-add-product')).toBeVisible()

  // Position › Line up with › Sofa › Left sides, from the keyboard's menu key.
  await panel.getByTestId('align-flush-left').click()
  await expect(panel.getByTestId('align-distance-left')).toHaveValue('0')
  await addFromCatalogue(page, 'Armchair')
  await expect(panel.getByLabel('Name')).toHaveValue('Armchair')
  await expect(canvas).toBeFocused()
  await page.keyboard.press('Shift+F10')
  await menu.getByRole('menuitem', { name: 'Position' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('End')
  await expect(
    page.getByRole('menuitem', { name: 'Line up with' }),
  ).toBeFocused()
  await page.keyboard.press('ArrowRight')
  // The other pieces, nearest first.
  await expect(
    page.getByRole('menuitem', { name: 'Sofa', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('menuitem', { name: 'Left sides' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(panel.getByTestId('align-distance-left')).toHaveValue('0')

  // A room's menu has the building's lock, with its key.
  await (
    await showLeftTab(page, 'Project')
  )
    .getByRole('region', { name: 'Rooms' })
    .getByRole('button')
    .first()
    .click()
  await canvas.focus()
  await page.keyboard.press('Shift+F10')
  const lockAll = menu.getByRole('menuitem', {
    name: /Lock rooms, walls, doors and windows/,
  })
  await expect(lockAll).toContainText('Shift+L')
  await lockAll.click()
  await expect(structureLock).toHaveText(
    'Unlock rooms, walls, doors and windows',
  )

  // The list of shortcuts has the new key.
  await page.keyboard.press('?')
  const shortcuts = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(
    shortcuts.getByText('Lock or unlock rooms, walls, doors and windows'),
  ).toBeVisible()
  await expect(shortcuts.getByText('Shift+L', { exact: true })).toBeVisible()
})

test('below 1024 px the panel waits behind "Show panel", and stays as it was left', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 800 })
  await openEditor(page)
  // The furniture is folded away on a narrow screen too.
  await page.getByRole('button', { name: 'Show furniture' }).click()
  await addFromCatalogue(page, 'Sofa')
  const panel = page.getByRole('region', { name: 'Item' })
  const show = page.getByRole('button', { name: 'Show panel' })
  await expect(show).toBeVisible()
  await expect(show).toHaveAttribute('aria-expanded', 'false')
  await expect(panel).toBeHidden()

  await show.click()
  await expect(panel).toBeVisible()
  const hide = page.getByRole('button', { name: 'Hide panel' })
  await expect(hide).toBeFocused()
  await expect(show).toBeHidden()

  // Scrolled to the end, "Hide panel" is still in reach.
  await page.setViewportSize({ width: 900, height: 500 })
  const scroller = page.getByTestId('panel-scroll')
  const scrolled = await scroller.evaluate((element) => {
    element.scrollTop = element.scrollHeight
    return element.scrollTop
  })
  expect(scrolled).toBeGreaterThan(0)
  await expect(hide).toBeInViewport({ ratio: 1 })
  await page.setViewportSize({ width: 900, height: 800 })

  // Remembered for the visit: once something is selected, the panel is there without asking.
  await page.reload()
  const project = await showLeftTab(page, 'Project')
  await project
    .getByRole('region', { name: 'Furniture on the plan' })
    .getByRole('button', { name: /^Sofa/ })
    .click()
  await expect(page.getByRole('button', { name: 'Hide panel' })).toBeVisible()
  await expect(panel).toBeVisible()
  await page.getByRole('button', { name: 'Hide panel' }).click()
  await expect(page.getByRole('button', { name: 'Show panel' })).toBeFocused()
  await expect(panel).toBeHidden()

  // On a wide screen the panel is simply there.
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.getByRole('button', { name: 'Show panel' })).toBeHidden()
  await expect(panel).toBeVisible()
})
