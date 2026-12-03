import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import type { Page } from '@playwright/test'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

/**
 * Opens the editor and draws a 5 x 3 m room around the plan origin (100 px is 1 m).
 * Its top wall is 150 px above the origin, its right wall 250 px to the right.
 */
async function openEditorWithRoom(page: Page) {
  await page.goto('/editor')
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await expect(page.locator('canvas').first()).toBeVisible()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas has no size')
  const originX = box.x + box.width / 2
  const originY = box.y + box.height / 2

  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(originX - 250, originY - 150)
  await page.mouse.down()
  await page.mouse.move(originX + 250, originY + 150, { steps: 5 })
  await page.mouse.up()
  return { canvas, originX, originY }
}

test('places a door in a wall and edits it in the panel', async ({ page }) => {
  const editor = await openEditorWithRoom(page)
  await page.getByRole('button', { name: 'Door', exact: true }).click()
  await expect(page.getByText('Click a wall to place a door.')).toBeVisible()
  // The top wall, one metre from its left end. The wall is 15 cm thick, just above the room.
  await page.mouse.click(editor.originX - 150, editor.originY - 157)

  const panel = page.getByRole('region', { name: 'Door' })
  await expect(panel.getByLabel('Width, cm')).toHaveValue('80')
  await expect(panel.getByLabel('Height, cm')).toHaveValue('200')
  // Centred on the click: 100 cm from the corner minus half the width.
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('60')
  await expect(
    page.getByRole('button', { name: 'Select', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')

  await panel.getByLabel('Width, cm').fill('90')
  await panel.getByLabel('Width, cm').press('Enter')
  await panel.getByLabel('From wall start, cm').fill('410')
  await panel.getByLabel('From wall start, cm').press('Enter')
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('410')

  // 420 + 90 would stick out of a 500 cm wall.
  await panel.getByLabel('From wall start, cm').fill('420')
  await panel.getByLabel('From wall start, cm').press('Enter')
  await expect(panel.getByRole('alert')).toHaveText(
    'The opening must stay inside the wall and clear of other openings.',
  )

  // A new door opens into the room. Change that from the panel, then back with the F key.
  const opens = panel.getByRole('group', { name: 'Opens' })
  await expect(
    opens.getByRole('button', { name: 'Into the room' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await opens.getByRole('button', { name: 'Outwards' }).click()
  await expect(opens.getByRole('button', { name: 'Outwards' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await editor.canvas.focus()
  await page.keyboard.press('f')
  await expect(
    opens.getByRole('button', { name: 'Into the room' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('h')
  await panel.getByRole('button', { name: 'Flip hinge side' }).click()
  await panel.getByRole('button', { name: 'Delete' }).click()
  await expect(panel).toBeHidden()
})

test('places a window from the keyboard and moves it with the arrows', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  await editor.canvas.focus()
  await page.keyboard.press('o')
  await page.keyboard.press('Enter')

  const panel = page.getByRole('region', { name: 'Window' })
  await expect(panel.getByLabel('Width, cm')).toHaveValue('120')
  await expect(panel.getByLabel('Sill height, cm')).toHaveValue('90')
  // The view centre is the room centre; the top wall wins the tie. Centred: (500 - 120) / 2.
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('190')

  await page.keyboard.press('ArrowRight')
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('200')
  // An arrow across the wall does nothing.
  await page.keyboard.press('ArrowDown')
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('200')

  await page.keyboard.press('Delete')
  await expect(panel).toBeHidden()
  // The room is still there.
  await expect(
    (await showLeftTab(page, 'Project')).getByRole('region', { name: 'Rooms' }),
  ).toContainText('15.00 m²')
})

test('drags a door along its wall and onto another wall', async ({ page }) => {
  const editor = await openEditorWithRoom(page)
  await page.getByRole('button', { name: 'Door', exact: true }).click()
  await page.mouse.click(editor.originX - 150, editor.originY - 157)
  const panel = page.getByRole('region', { name: 'Door' })
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('60')

  // Grab the door in its middle and drag it one metre to the right.
  await page.mouse.move(editor.originX - 150, editor.originY - 157)
  await page.mouse.down()
  await page.mouse.move(editor.originX - 50, editor.originY - 157, { steps: 5 })
  await page.mouse.up()
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('160')

  // Then onto the right wall, in its middle: 150 cm from its top end minus half the width.
  await page.mouse.move(editor.originX - 50, editor.originY - 157)
  await page.mouse.down()
  await page.mouse.move(editor.originX + 257, editor.originY, { steps: 8 })
  await page.mouse.up()
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('110')
})

test('tells the user to draw walls first', async ({ page }) => {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByRole('button', { name: 'Window', exact: true }).click()
  await expect(
    page.getByText(
      'Draw a room or a wall first: doors and windows go into walls.',
    ),
  ).toBeVisible()
})

test('a value typed in the panel goes to the door it was typed for', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  const doorAt = async (x: number) => {
    await page.getByRole('button', { name: 'Door', exact: true }).click()
    await page.mouse.click(editor.originX + x, editor.originY - 157)
  }
  await doorAt(-150)
  await doorAt(100)
  const panel = page.getByRole('region', { name: 'Door' })

  // Select the first door, type a width and, without pressing Enter, click the second door.
  await page.mouse.click(editor.originX - 150, editor.originY - 157)
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('60')
  await panel.getByLabel('Width, cm').fill('90')
  await page.mouse.click(editor.originX + 100, editor.originY - 157)
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('310')
  await expect(panel.getByLabel('Width, cm')).toHaveValue('80')

  await page.mouse.click(editor.originX - 150, editor.originY - 157)
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('60')
  await expect(panel.getByLabel('Width, cm')).toHaveValue('90')
})

test('reaches a door from the keyboard, and explains a refused corner', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  await editor.canvas.focus()
  await page.keyboard.press('o')
  await page.keyboard.press('Enter')
  const windowPanel = page.getByRole('region', { name: 'Window' })
  await expect(windowPanel).toBeVisible()

  // A second window from the same view goes beside the first one instead of failing.
  await page.keyboard.press('o')
  await page.keyboard.press('Enter')
  await expect(windowPanel.getByLabel('From wall start, cm')).not.toHaveValue(
    '190',
  )

  // N walks through the plan: the room, then the two windows.
  await page.keyboard.press('Escape')
  await expect(windowPanel).toBeHidden()
  await page.keyboard.press('n')
  await expect(page.getByTestId('corner-handle')).toHaveCount(4)
  await page.keyboard.press('n')
  await expect(windowPanel.getByLabel('From wall start, cm')).toHaveValue('190')

  // The first window sits in the middle of the top wall, where a new corner would go.
  await page.keyboard.press('Shift+N')
  await page.getByTestId('add-corner').first().click()
  await expect(
    page.getByText('A corner cannot go in the middle of a door or window.'),
  ).toBeVisible()
  await expect(page.getByTestId('corner-handle')).toHaveCount(4)
})

test('duplicates a window, and says so when the wall is full', async ({
  page,
}) => {
  const editor = await openEditorWithRoom(page)
  await page.getByRole('button', { name: 'Window', exact: true }).click()
  // The top wall is 5 m: a window 120 cm wide, from 40 to 160 cm.
  await page.mouse.click(editor.originX - 150, editor.originY - 157)
  const panel = page.getByRole('region', { name: 'Window' })
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('40')

  await page.keyboard.press('ControlOrMeta+d')
  // The copy is selected: it starts 10 cm after the first one ends.
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('170')

  await panel.getByRole('button', { name: 'Duplicate' }).click()
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('300')
  // 40..160, 170..290, 300..420 of 500: no room for a fourth.
  await panel.getByRole('button', { name: 'Duplicate' }).click()
  await expect(
    page.getByText('This wall has no room for a copy.'),
  ).toBeVisible()
})

test('changes the width of a door by its ends', async ({ page }) => {
  const editor = await openEditorWithRoom(page)
  await page.getByRole('button', { name: 'Door', exact: true }).click()
  await page.mouse.click(editor.originX - 150, editor.originY - 157)
  const panel = page.getByRole('region', { name: 'Door' })
  await expect(panel.getByLabel('Width, cm')).toHaveValue('80')
  await expect(page.getByTestId('opening-size')).toHaveText('80 cm')

  // The far end of the door is 140 cm from the corner: pull it 40 cm further along the wall.
  const far = page.getByRole('button', { name: /^Edge 2 of the opening/ })
  const box = await far.boundingBox()
  if (!box) throw new Error('handle has no size')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + 20, { steps: 5 })
  await page.mouse.up()
  await expect(panel.getByLabel('Width, cm')).toHaveValue('120')
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('60')
  await expect(page.getByTestId('opening-size')).toHaveText('120 cm')

  // From the keyboard: the near end one centimetre to the left.
  const near = page.getByRole('button', { name: /^Edge 1 of the opening/ })
  await near.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(panel.getByLabel('Width, cm')).toHaveValue('121')
  await expect(panel.getByLabel('From wall start, cm')).toHaveValue('59')
  // An arrow across the wall does nothing.
  await page.keyboard.press('ArrowUp')
  await expect(panel.getByLabel('Width, cm')).toHaveValue('121')

  // The key press and the drag are one step each to undo.
  await page.keyboard.press('ControlOrMeta+z')
  await expect(panel.getByLabel('Width, cm')).toHaveValue('120')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(panel.getByLabel('Width, cm')).toHaveValue('80')
})
