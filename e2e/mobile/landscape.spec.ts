import { expect, test } from '../fixtures'
import { PHONE_FLAT, openPhoneFlat, tapPlanAt } from '../support/phoneFlat'

// A phone held sideways is still a phone (answer 1): under 500 px tall on a touch screen.
test.use({
  account: 'signed-in',
  accountProjects: [PHONE_FLAT],
  viewport: { width: 844, height: 390 },
})

test('a phone held sideways keeps the phone layout, the sheet at the side', async ({
  page,
}) => {
  await openPhoneFlat(page)
  await expect(page.getByTestId('phone-bar')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Tools' })).toHaveCount(0)
  await tapPlanAt(page, { x: 2500, y: 3450 })
  const sheet = page.getByTestId('item-sheet')
  await expect(sheet).toBeVisible()
  // At the right side, the whole height: the plan keeps its width beside it.
  const box = await sheet.boundingBox()
  expect(box?.width ?? 0).toBeLessThan(844 / 2 + 1)
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeGreaterThanOrEqual(843)
  // A keyboard (a tablet's, a phone's) closes it with Escape, from inside it too.
  await sheet.getByTestId('item-sheet-move').focus()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
})
