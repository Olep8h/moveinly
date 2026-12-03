import { expect, test } from './fixtures'
import { openFurnitureRoom, showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

/** The list of furniture that is on the plan. */
const placedIn = async (page: Page) =>
  (await showLeftTab(page, 'Project')).getByRole('region', {
    name: 'Furniture on the plan',
  })

/** Opens the editor and returns the screen position of the plan origin (the canvas centre); 100 px is 1 m. */
async function openEditor(page: Page) {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  return {
    canvas,
    originX: box.x + box.width / 2,
    originY: box.y + box.height / 2,
  }
}

test('adds a furniture item and edits it in the panel', async ({ page }) => {
  await openEditor(page)
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await furniture.getByRole('button', { name: 'Sofa', exact: true }).click()

  const panel = page.getByRole('region', { name: 'Item' })
  await expect(panel.getByLabel('Name')).toHaveValue('Sofa')
  await expect(panel.getByLabel('Width, cm')).toHaveValue('220')
  await expect(panel.getByLabel('Depth, cm')).toHaveValue('95')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('0')
  await expect(
    (await placedIn(page)).getByRole('button', { name: /Sofa 220 × 95/ }),
  ).toHaveAttribute('aria-pressed', 'true')

  await panel.getByLabel('Name').fill('Corner sofa')
  await panel.getByLabel('Name').press('Enter')
  await panel.getByLabel('Width, cm').fill('260')
  await panel.getByLabel('Width, cm').press('Enter')
  await expect(
    (await placedIn(page)).getByRole('button', {
      name: /Corner sofa 260 × 95/,
    }),
  ).toBeVisible()

  // Taller than the room.
  await panel.getByLabel('Height, cm').fill('300')
  await panel.getByLabel('Height, cm').press('Enter')
  await expect(panel.getByRole('alert')).toHaveText(
    'Enter at least 1 cm. The item must fit under the ceiling (260 cm).',
  )

  await panel.getByRole('button', { name: 'Rotate 90°' }).click()
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('90')
  await panel.getByLabel('Rotation, °').fill('-45')
  await panel.getByLabel('Rotation, °').press('Enter')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('315')
})

test('moves, rotates and deletes an item from the keyboard', async ({
  page,
}) => {
  const editor = await openEditor(page)
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await openFurnitureRoom(page, 'Bedroom')
  await furniture
    .getByRole('button', { name: 'Double bed', exact: true })
    .focus()
  await page.keyboard.press('Enter')
  const panel = page.getByRole('region', { name: 'Item' })
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('0')

  // Focus is on the plan after adding: Q and E turn the item.
  await expect(editor.canvas).toBeFocused()
  await page.keyboard.press('e')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('15')
  await page.keyboard.press('Shift+Q')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('285')

  // The rotate handle works with the arrow keys too.
  await page.getByRole('button', { name: /^Rotate\. Drag/ }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('300')

  // Deselect, then pick the item again from the list.
  await editor.canvas.focus()
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await (
    await placedIn(page)
  )
    .getByRole('button', { name: /^Double bed 160/ })
    .click()
  await expect(panel).toBeVisible()

  await editor.canvas.focus()
  await page.keyboard.press('Delete')
  await expect(panel).toBeHidden()
  await expect(await placedIn(page)).toBeHidden()
})

test('drags an item, and warns when it overlaps a wall', async ({ page }) => {
  const editor = await openEditor(page)
  // A 5 x 3 m room around the origin.
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(editor.originX - 250, editor.originY - 150)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 250, editor.originY + 150, {
    steps: 5,
  })
  await page.mouse.up()

  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await openFurnitureRoom(page, 'Dining')
  await furniture
    .getByRole('button', { name: 'Dining table', exact: true })
    .click()
  await expect(
    page.getByText(
      'Drag to move, drag a square handle to resize. Q and E rotate.',
    ),
  ).toBeVisible()

  // The table (140 x 80 cm) is in the middle of the room. Drag it left until it crosses the wall.
  await page.mouse.move(editor.originX, editor.originY)
  await page.mouse.down()
  await page.mouse.move(editor.originX - 200, editor.originY, { steps: 8 })
  await page.mouse.up()
  await expect(
    page.getByText('This item overlaps a wall or another item.'),
  ).toBeVisible()
  await expect(
    (await placedIn(page)).getByRole('button', { name: /table overlaps/ }),
  ).toBeVisible()

  // Drag it back near the wall: it snaps flush against the inner face and the warning goes.
  await page.mouse.move(editor.originX - 200, editor.originY)
  await page.mouse.down()
  await page.mouse.move(editor.originX - 177, editor.originY, { steps: 8 })
  await page.mouse.up()
  await expect(
    (await placedIn(page)).getByRole('button', { name: /table 140 × 80/ }),
  ).toBeVisible()

  // Turn it with the round handle: drag the handle from behind the table to its right side.
  const handle = page.getByTestId('item-rotate-handle')
  const box = await handle.boundingBox()
  if (!box) throw new Error('no rotate handle')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(editor.originX - 80, editor.originY, { steps: 8 })
  await page.mouse.up()
  await expect(
    page.getByRole('region', { name: 'Item' }).getByLabel('Rotation, °'),
  ).toHaveValue('90')
})

test('duplicates an item beside the original', async ({ page }) => {
  await openEditor(page)
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await openFurnitureRoom(page, 'Dining')
  await furniture.getByRole('button', { name: 'Chair', exact: true }).click()
  await page
    .getByRole('region', { name: 'Item' })
    .getByRole('button', { name: 'Duplicate' })
    .click()
  await expect(
    (await placedIn(page)).getByRole('button', { name: /^Chair 45/ }),
  ).toHaveCount(2)
  await expect((await placedIn(page)).getByText('overlaps')).toBeHidden()
})

test('resizes an item by its handles and shows the size', async ({ page }) => {
  const editor = await openEditor(page)
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await openFurnitureRoom(page, 'Dining')
  await furniture
    .getByRole('button', { name: 'Dining table', exact: true })
    .click()
  const panel = page.getByRole('region', { name: 'Item' })
  await expect(page.getByTestId('item-size')).toHaveText('140 × 80 cm')

  // The table is 140 x 80 cm around the origin: its right side is 70 px to the right.
  await page.mouse.move(editor.originX + 70, editor.originY)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 100, editor.originY, { steps: 6 })
  await page.mouse.up()
  await expect(page.getByTestId('item-size')).toHaveText('170 × 80 cm')
  await expect(panel.getByLabel('Width, cm')).toHaveValue('170')

  // The same from the keyboard: the front right corner, one centimetre at a time.
  await page
    .getByRole('button', { name: /^Resize: front right corner/ })
    .focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Shift+ArrowDown')
  await expect(page.getByTestId('item-size')).toHaveText('171 × 91 cm')

  // One undo step per resize gesture.
  await editor.canvas.focus()
  await page.keyboard.press('ControlOrMeta+z')
  await page.keyboard.press('ControlOrMeta+z')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.getByTestId('item-size')).toHaveText('170 × 80 cm')
})

test('changes the colour of an item from the panel', async ({ page }) => {
  await openEditor(page)
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Sofa', exact: true })
    .click()
  const colours = page
    .getByRole('region', { name: 'Item' })
    .getByRole('group', { name: 'Colour' })
  await expect(colours.getByRole('button', { name: 'Coral' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await colours.getByRole('button', { name: 'Blue' }).click()
  await expect(colours.getByRole('button', { name: 'Blue' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('offers the actions for an item in a context menu', async ({ page }) => {
  const editor = await openEditor(page)
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await openFurnitureRoom(page, 'Dining')
  await furniture.getByRole('button', { name: 'Chair', exact: true }).click()
  await page.keyboard.press('Escape')
  const panel = page.getByRole('region', { name: 'Item' })
  await expect(panel).toBeHidden()

  // A right click selects the chair and opens its menu.
  await page.mouse.click(editor.originX, editor.originY, { button: 'right' })
  const menu = page.getByRole('menu', { name: 'Actions for the selection' })
  await expect(panel).toBeVisible()
  await menu.getByRole('menuitem', { name: /Rotate 90°/ }).click()
  await expect(panel.getByLabel('Rotation, °')).toHaveValue('90')

  // From the keyboard: Shift+F10 on the plan, then Enter.
  await expect(editor.canvas).toBeFocused()
  await page.keyboard.press('Shift+F10')
  // Opened from the keyboard, the menu starts on its first action.
  await expect(menu.getByRole('menuitem', { name: /Duplicate/ })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(menu).toBeHidden()
  await expect(
    (await placedIn(page)).getByRole('button', { name: /^Chair 45/ }),
  ).toHaveCount(2)

  // The colour submenu.
  await page.mouse.click(editor.originX, editor.originY, { button: 'right' })
  await menu.getByRole('menuitem', { name: 'Colour' }).click()
  await page.getByRole('menuitemradio', { name: 'Yellow' }).click()
  await expect(
    panel.getByRole('group', { name: 'Colour' }).getByRole('button', {
      name: 'Yellow',
    }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(menu).toBeHidden()

  // Delete from the menu; a right click on empty space opens nothing.
  await page.mouse.click(editor.originX, editor.originY, { button: 'right' })
  await menu.getByRole('menuitem', { name: /Delete item/ }).click()
  await expect(
    (await placedIn(page)).getByRole('button', { name: /^Chair 45/ }),
  ).toHaveCount(1)
  await page.mouse.click(editor.originX - 300, editor.originY - 200, {
    button: 'right',
  })
  await expect(menu).toBeHidden()
  // And it does not pop up later, when something is selected.
  await (await placedIn(page)).getByRole('button').click()
  await expect(page.getByRole('region', { name: 'Item' })).toBeVisible()
  await expect(menu).toBeHidden()
})

test('duplicates with Ctrl+D', async ({ page }) => {
  const editor = await openEditor(page)
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await openFurnitureRoom(page, 'Dining')
  await furniture.getByRole('button', { name: 'Chair', exact: true }).click()
  await expect(editor.canvas).toBeFocused()
  await page.keyboard.press('ControlOrMeta+d')
  await expect(
    (await placedIn(page)).getByRole('button', { name: /^Chair 45/ }),
  ).toHaveCount(2)
})

test('searches the catalogue in both languages and drops an item on the plan', async ({
  page,
}) => {
  const editor = await openEditor(page)
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  const search = furniture.getByRole('searchbox', { name: 'Search furniture' })

  await search.fill('zidle')
  await expect(furniture.getByRole('listitem')).toHaveText([
    // In the order of the rooms they are listed under: kitchen, dining, work.
    /Bar stool/,
    /Chair/,
    /Office chair/,
  ])
  await search.fill('spaceship')
  await expect(furniture.getByRole('status')).toContainText('Nothing found')
  await search.fill('couch')
  await expect(furniture.getByRole('status')).toHaveText('5 found')
  await search.fill('wardrobe')

  // Drag the wardrobe onto the plan, two metres right of and one metre above the origin.
  await openFurnitureRoom(page, 'Bedroom')
  await furniture
    .getByRole('button', { name: 'Wardrobe', exact: true })
    .dragTo(editor.canvas, {
      targetPosition: await (async () => {
        const box = await editor.canvas.boundingBox()
        if (!box) throw new Error('canvas has no size')
        return {
          x: editor.originX + 200 - box.x,
          y: editor.originY - 100 - box.y,
        }
      })(),
    })
  await expect(
    (await placedIn(page)).getByRole('button', { name: /Wardrobe 150 × 60/ }),
  ).toHaveAttribute('aria-pressed', 'true')
  // It is where it was dropped: a click there keeps it selected, a click at the origin does not.
  await page.mouse.click(editor.originX + 200, editor.originY - 100)
  await expect(page.getByRole('region', { name: 'Item' })).toBeVisible()
  await page.mouse.click(editor.originX, editor.originY)
  await expect(page.getByRole('region', { name: 'Item' })).toBeHidden()

  // Let go over a panel instead of the plan (the selected wardrobe's card): nothing is added.
  await page.mouse.click(editor.originX + 200, editor.originY - 100)
  await showLeftTab(page, 'Furniture')
  await openFurnitureRoom(page, 'Bedroom')
  await furniture
    .getByRole('button', { name: 'Wardrobe', exact: true })
    .dragTo(page.getByRole('region', { name: 'Item' }))
  await expect((await placedIn(page)).getByRole('button')).toHaveCount(1)

  // The panel folds away and comes back, with the focus on its tab.
  await showLeftTab(page, 'Furniture')
  await page.getByRole('button', { name: 'Hide furniture' }).click()
  await expect(furniture).toBeHidden()
  const show = page.getByRole('button', { name: 'Show furniture' })
  await expect(show).toBeFocused()
  await show.click()
  await expect(
    page.getByRole('tab', { name: 'Furniture', exact: true }),
  ).toBeFocused()
  await expect(search).toHaveValue('wardrobe')
})

test('adds a corner sofa and changes the shape of an item', async ({
  page,
}) => {
  await openEditor(page)
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await furniture
    .getByRole('button', { name: 'Corner sofa', exact: true })
    .click()
  const panel = page.getByRole('region', { name: 'Item' })
  // The choice of shape is under "More"; the cut's sizes stand by the item's sizes.
  await expect(panel.getByLabel('Cut width, cm')).toBeVisible()
  await panel.getByRole('button', { name: 'More', exact: true }).click()
  const shape = panel.getByRole('group', { name: 'Shape' })
  await expect(shape.getByRole('button', { name: 'Corner' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(panel.getByLabel('Cut width, cm')).toHaveValue('165')

  // The cut cannot be as wide as the sofa.
  await panel.getByLabel('Cut width, cm').fill('260')
  await panel.getByLabel('Cut width, cm').press('Enter')
  await expect(panel.getByRole('alert')).toHaveText(
    'The cut must be smaller than the item.',
  )
  await panel.getByLabel('Cut width, cm').fill('150')
  await panel.getByLabel('Cut width, cm').press('Enter')
  await panel
    .getByRole('group', { name: 'Cut side' })
    .getByRole('button', { name: 'Left' })
    .click()

  // Narrower sofa, narrower cut: it stays a corner sofa.
  const width = panel.getByLabel('Width, cm', { exact: true })
  await width.fill('130')
  await width.press('Enter')
  await expect(panel.getByLabel('Cut width, cm')).toHaveValue('75')

  await shape.getByRole('button', { name: 'Round' }).click()
  await expect(panel.getByLabel('Cut width, cm')).toBeHidden()
  await expect(shape.getByRole('button', { name: 'Round' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('warns when an item stands where a door opens', async ({ page }) => {
  const editor = await openEditor(page)
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(editor.originX - 250, editor.originY - 150)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 250, editor.originY + 150, {
    steps: 5,
  })
  await page.mouse.up()
  // A door in the top wall, opening into the room.
  await page.getByRole('button', { name: 'Door', exact: true }).click()
  await page.mouse.click(editor.originX, editor.originY - 157)

  const box = await editor.canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  await openFurnitureRoom(page, 'Dining')
  await page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: 'Chair', exact: true })
    .dragTo(editor.canvas, {
      targetPosition: {
        x: editor.originX - box.x,
        y: editor.originY - 110 - box.y,
      },
    })
  await expect((await placedIn(page)).getByRole('button')).toContainText(
    'blocks a door',
  )
  await expect(
    page.getByText('This item stands where a door opens.'),
  ).toBeVisible()

  // The warning is there as soon as the project is opened again, before anything is changed.
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  await page.reload()
  await expect((await placedIn(page)).getByRole('button')).toContainText(
    'blocks a door',
  )
})

test('a table lamp dragged over a table stands on it and moves with it', async ({
  page,
}) => {
  const editor = await openEditor(page)
  const furniture = page.getByRole('tabpanel', {
    name: 'Furniture',
    exact: true,
  })
  await furniture
    .getByRole('button', { name: 'Coffee table', exact: true })
    .click()
  await openFurnitureRoom(page, 'Lighting')
  await furniture
    .getByRole('button', { name: 'Table lamp', exact: true })
    .click()
  const panel = page.getByRole('region', { name: 'Item' })
  // The lamp landed beside the table, on the floor. Its height is under "More".
  await expect(panel.getByLabel('Name')).toHaveValue('Table lamp')
  await panel.getByRole('button', { name: 'More', exact: true }).click()
  await expect(panel.getByLabel('Above floor, cm')).toBeVisible()
  await expect(panel.getByTestId('item-stands-on')).toHaveCount(0)

  // Dragged onto the table (the table is in the middle of the view).
  const lamp = page.getByRole('region', { name: 'Furniture on the plan' })
  // The lamp is still selected: its size label shows where it is.
  const size = page.getByTestId('item-size')
  const box = await size.boundingBox()
  if (!box) throw new Error('the lamp has no size label')
  // The size label hangs under the lamp: the lamp itself is a little above it.
  const from = { x: box.x + box.width / 2, y: box.y - 24 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(editor.originX, editor.originY, { steps: 8 })
  await page.mouse.up()
  await expect(panel.getByTestId('item-stands-on')).toHaveText(
    'Stands on: Coffee table. It moves with it.',
  )
  await expect(panel.getByLabel('Above floor, cm')).toHaveValue('45')

  // The table is moved with the keyboard: the lamp goes with it, and stays on it.
  await showLeftTab(page, 'Project')
  await lamp.getByRole('button', { name: /Coffee table/ }).click()
  await editor.canvas.focus()
  await page.keyboard.press('Shift+ArrowRight')
  await lamp.getByRole('button', { name: /Table lamp/ }).click()
  await expect(panel.getByTestId('item-stands-on')).toBeVisible()
  // Dragged off the table, the lamp is on the floor again.
  await editor.canvas.focus()
  for (let step = 0; step < 3; step++)
    await page.keyboard.press('Shift+ArrowDown')
  await expect(panel.getByTestId('item-stands-on')).toHaveCount(0)
  await expect(panel.getByLabel('Above floor, cm')).toHaveValue('0')
})
