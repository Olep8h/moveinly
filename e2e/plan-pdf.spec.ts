import { expect, test } from './fixtures'
import { PHONE_FLAT } from './support/phoneFlat'
import { chooseExport, expectWords, readPdf } from './support/planPdf'
import { leavePage } from './support/visit'

// The plan as a PDF (docs/superpowers/specs/2026-12-17-dimension-lines-and-pdf.md).
test.use({ account: 'signed-in', accountProjects: [PHONE_FLAT] })

const FONT = /\/Inter-Regular[^/]*\.ttf/

test('makes the plan to scale: the flat, then each room with its sizes and furniture', async ({
  page,
  trackedEvents,
}) => {
  await page.goto(`/projects/${PHONE_FLAT.id}`)
  // Nothing of it is loaded before someone opens the menu.
  const early: string[] = []
  page.on('request', (request) => {
    if (FONT.test(request.url())) early.push(request.url())
  })
  const trigger = page.getByRole('button', { name: 'Export', exact: true })
  await expect(page.locator('canvas').first()).toBeVisible()
  expect(early).toEqual([])

  // By the keyboard alone.
  await trigger.focus()
  await page.keyboard.press('Enter')
  const item = page.getByRole('menuitem', { name: 'Plan as PDF' })
  await expect(item).toBeFocused()
  const download = page.waitForEvent('download')
  await page.keyboard.press('Enter')
  const file = await download
  expect(file.suggestedFilename()).toBe('karlin-flat-floor-plan.pdf')
  await expect(page.getByTestId('plan-pdf-status')).toHaveText(
    'The PDF has been downloaded.',
  )
  await expect(trigger).toBeFocused()
  // Noted once, as a step of its own (the project's file is another), and sent when the page is left.
  await leavePage(page)
  await expect
    .poll(() => trackedEvents.filter((name) => name === 'plan_pdf_made'))
    .toHaveLength(1)
  expect(trackedEvents).not.toContain('project_exported')

  const [overview, living, bedroom, ...more] = await readPdf(file)
  expect(more).toEqual([])
  expect([overview.width, overview.height]).toEqual([297, 210])
  expectWords(overview.text, [
    'Karlín flat',
    'Scale 1 : 50',
    'Living room',
    'Bedroom',
  ])
  expectWords(living.text, [
    'Living room',
    '20.00 m²',
    '500',
    '400',
    'Sofa',
    '220 × 95 cm, height 80 cm',
    'Arlo 3-seat sofa',
    'Doors and windows',
  ])
  expectWords(bedroom.text, ['Bedroom', '350'])
})

test('in Czech the sheets are in Czech', async ({ page }) => {
  await page.goto(`/cs/projects/${PHONE_FLAT.id}`)
  await page.getByRole('button', { name: 'Exportovat', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: 'Půdorys v PDF' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('karlin-flat-pudorys.pdf')
  const [overview, living] = await readPdf(file)
  expectWords(overview.text, ['Půdorys', 'Měřítko 1 : 50', 'místností'])
  expectWords(living.text, ['Nábytek', 'Dveře a okna', 'parapet 85 cm'])
})

test('says when it could not be made, and makes it on "Try again"', async ({
  page,
}) => {
  await page.goto(`/projects/${PHONE_FLAT.id}`)
  await page.route(FONT, (route) => route.abort())
  await chooseExport(page, 'Plan as PDF')
  const failed = page
    .getByRole('alert')
    .filter({ hasText: 'The PDF could not be made' })
  await expect(failed).toBeVisible()
  await page.unroute(FONT)
  const download = page.waitForEvent('download')
  await failed.getByRole('button', { name: 'Try again' }).click()
  expect((await download).suggestedFilename()).toContain('.pdf')
  await expect(failed).toBeHidden()
})

test('a project card makes it too', async ({ page }) => {
  await page.goto('/projects')
  await page.getByRole('button', { name: 'Actions for Karlín flat' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: 'Plan as PDF' }).click()
  expect(await readPdf(await download)).toHaveLength(3)
})

test.describe('an empty plan', () => {
  test.use({ accountProjects: [] })
  test('has nothing to print, and the menu says so', async ({ page }) => {
    await page.goto('/editor')
    await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const item = page.getByRole('menuitem', { name: 'Plan as PDF' })
    await expect(item).toHaveAttribute('aria-disabled', 'true')
    await expect(item).toContainText('Draw a room first')
    await expect(
      page.getByRole('menuitem', { name: 'Export to file' }),
    ).not.toHaveAttribute('aria-disabled', 'true')
  })
})
