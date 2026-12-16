import { expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import { makeJpxPdf, makePlanPdf, planJp2 } from './support/pdf'
import { approvedAccess } from './support/planDrafts'
import { makePlanPng } from './support/png'
import { safariPinch } from './support/safariPinch'
import type { Locator, Page } from '@playwright/test'

/**
 * "Plan from a picture (beta)": the guided page from the projects page to the editor, against
 * the stand-in of S2's `/api/plan-drafts` (a small synthetic draft, never a real plan).
 */

test.use({ account: 'signed-in' })

const planCard = (page: Page) =>
  page.getByRole('region', { name: 'Start from your plan' })

const choosePicture = (page: Page, name = 'plan.png') =>
  page.getByTestId('picture-file-input').setInputFiles({
    name,
    mimeType: 'image/png',
    buffer: makePlanPng(600, 400),
  })

/** What every layer of the plan's canvas shows now, to tell whether the view or the picture changed. */
const canvasPixels = (page: Page) =>
  page
    .locator('#editor-canvas canvas')
    .evaluateAll((canvases) =>
      canvases
        .map((canvas) => (canvas as HTMLCanvasElement).toDataURL())
        .join('|'),
    )

/** The canvas once it has stopped changing (the picture decoded and drawn). */
async function steadyCanvas(page: Page): Promise<string> {
  let last = ''
  await expect
    .poll(async () => {
      const now = await canvasPixels(page)
      const isSteady = now === last
      last = now
      return isSteady
    })
    .toBe(true)
  return last
}

async function readThePlan(page: Page) {
  await expect(
    page.getByRole('heading', { name: 'Prepare the picture' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Read the plan' }).click()
  await expect(
    page.getByRole('heading', { name: 'Reading your plan' }),
  ).toBeVisible()
}

async function viewBoxOf(preview: Locator) {
  const value = (await preview.getAttribute('viewBox')) ?? ''
  const [x, y, width, height] = value.split(' ').map(Number)
  return { x, y, width, height }
}

test.describe('with access', () => {
  test.beforeEach(({ planDrafts, aiAccess }) => {
    planDrafts.enabled = true
    aiAccess.access = approvedAccess()
  })

  test('from "New project" to the draft in the editor, one undo step', async ({
    page,
    planDrafts,
  }) => {
    await page.goto('/projects')
    await page.getByRole('button', { name: 'New project' }).first().click()
    await expect(page).toHaveURL(/\/projects\/new$/)
    await expect(
      page.getByRole('heading', { name: 'How do you want to start?' }),
    ).toBeVisible()
    await expect(planCard(page)).toContainText('Attempts left: 3 of 3')
    // The tab is named after the step.
    await expect(page).toHaveTitle('How do you want to start? · moveinly')
    // "Draw it yourself" holds a picture, so it stands as tall as the plan card.
    const drawCard = page.getByRole('region', { name: 'Draw it yourself' })
    await expect(drawCard.getByTestId('draw-picture')).toBeVisible()
    const [planBox, drawBox] = await Promise.all([
      planCard(page).boundingBox(),
      drawCard.boundingBox(),
    ])
    expect(drawBox?.height).toBeCloseTo(planBox?.height ?? 0, 0)

    await choosePicture(page)
    await expect(page).toHaveTitle('Prepare the picture · moveinly')
    await readThePlan(page)
    await expect(page).toHaveTitle('Reading your plan · moveinly')
    await expect(page.getByText('You can close this tab.')).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Here is the draft' }),
    ).toBeVisible({ timeout: 15_000 })
    await expect(page).toHaveTitle('Here is the draft · moveinly')

    // The request: the sheet itself first, at 0, 0 and its own size, then four quarters.
    expect(planDrafts.sent).toHaveLength(1)
    const [sent] = planDrafts.sent
    expect(sent.tiles.map((tile) => tile.role)).toEqual([
      'whole',
      'top-left',
      'top-right',
      'bottom-left',
      'bottom-right',
    ])
    expect(sent.tiles[0]).toMatchObject({
      x: 0,
      y: 0,
      width: sent.width,
      height: sent.height,
      mediaType: 'image/jpeg',
    })
    // Enlarged to the model's limit: here its 3.75 megapixels (600 × 400 → 2369 × 1579).
    expect([sent.width, sent.height]).toEqual([2369, 1579])

    await expect(
      page.getByText('Rooms: 2 · doors: 1 · windows: 1'),
    ).toBeVisible()
    await expect(
      page.getByText(
        /^The numbers on the sheet do not agree with each other\./,
      ),
    ).toBeVisible()
    await expect(
      page.getByText('The balcony door is drawn faintly.'),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Try again (2 left)' }),
    ).toBeVisible()

    await page.getByRole('button', { name: 'Use this draft' }).click()
    await expect(page).toHaveURL(/\/projects\/(?!new)[^/]+$/)
    await expect(page.getByText(/^Draft added: rooms 2/)).toBeVisible()
    // The view opens fitted to the rooms and the part of the sheet cut around them: fitting it
    // again changes nothing.
    await page.mouse.move(0, 0)
    const opened = await steadyCanvas(page)
    const fit = page.getByRole('button', { name: 'Show the whole plan' })
    await fit.click()
    await expect.poll(() => canvasPixels(page)).toBe(opened)

    const project = await showLeftTab(page, 'Project')
    await expect(project.getByText('Living room')).toBeVisible()
    await expect(project.getByText('Bedroom')).toBeVisible()

    // The sheet is cut down to the rooms; the whole of it is one checkbox away.
    const wholeSheet = project.getByRole('checkbox', {
      name: 'Show the whole sheet',
    })
    await expect(wholeSheet).not.toBeChecked()
    // "Width on plan" is the width of the part shown.
    const width = project.getByLabel('Width on plan, m')
    const metres = async () =>
      Number((await width.inputValue()).replace(',', '.'))
    const cutWidth = await metres()
    await wholeSheet.check()
    await expect(wholeSheet).toBeChecked()
    await expect.poll(() => canvasPixels(page)).not.toBe(opened)
    await expect.poll(metres).toBeGreaterThan(cutWidth)
    await wholeSheet.uncheck()
    await expect(wholeSheet).not.toBeChecked()
    await expect.poll(() => canvasPixels(page)).toBe(opened)
    await expect.poll(metres).toBe(cutWidth)

    // The toolbar's Undo (Ctrl+Z; the message went with the picture's change) takes the rooms
    // away; the picture stays under the plan.
    await page
      .getByRole('group', { name: 'History' })
      .getByRole('button', { name: 'Undo', exact: true })
      .click()
    await expect(project.getByText('Living room')).toHaveCount(0)
    await expect(
      project.getByRole('button', { name: 'Add plan image' }),
    ).toHaveCount(0)
    // The picture keeps its cut (it is not part of the history); shown whole, it cannot be cut
    // down again while nothing is drawn, and says why.
    await expect(wholeSheet).not.toBeChecked()
    await wholeSheet.check()
    await expect(wholeSheet).toBeDisabled()
    await expect(wholeSheet).toHaveAccessibleDescription(
      'Draw a room over the image to show only the part around it.',
    )
  })

  test('"Undo" in the message takes the whole draft back: no rooms, the whole sheet', async ({
    page,
  }) => {
    await page.goto('/projects/new')
    await choosePicture(page)
    await readThePlan(page)
    await page
      .getByRole('button', { name: 'Use this draft' })
      .click({ timeout: 15_000 })
    await expect(page).toHaveURL(/\/projects\/(?!new)[^/]+$/)
    const toast = page.getByTestId('action-toast')
    await expect(toast.getByText(/^Draft added: rooms 2/)).toBeVisible()
    await toast.getByRole('button', { name: 'Undo', exact: true }).click()
    await expect(toast.getByRole('status')).toBeEmpty()

    const project = await showLeftTab(page, 'Project')
    await expect(project.getByText('Living room')).toHaveCount(0)
    await expect(project.getByText('Bedroom')).toHaveCount(0)
    // The picture stays, shown whole: with nothing drawn it cannot be cut down again.
    await expect(
      project.getByRole('button', { name: 'Add plan image' }),
    ).toHaveCount(0)
    const wholeSheet = project.getByRole('checkbox', {
      name: 'Show the whole sheet',
    })
    await expect(wholeSheet).toBeChecked()
    await expect(wholeSheet).toBeDisabled()
  })

  test('a plan without dimensions: the scale is set first', async ({
    page,
    planDrafts,
  }) => {
    planDrafts.outcome = 'plan-without-scale'
    await page.goto('/projects/new')
    await choosePicture(page)
    await readThePlan(page)
    const scale = page.getByRole('region', { name: 'Set the scale' })
    await expect(scale).toBeVisible({ timeout: 15_000 })
    const use = page.getByRole('button', { name: 'Use this draft' })
    await expect(use).toHaveAttribute('aria-disabled', 'true')
    await expect(page.getByText('Set the scale first.')).toBeVisible()

    // A drag only moves the view; two clicks mark the line.
    const preview = page.getByTestId('draft-preview')
    const box = await preview.boundingBox()
    if (!box) throw new Error('no preview')
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    await page.mouse.move(cx + 60, cy + 20, { steps: 5 })
    await page.mouse.up()
    await expect(page.getByRole('slider')).toHaveCount(0)
    await page.mouse.click(cx - 100, cy)
    await page.mouse.click(cx + 100, cy)
    await expect(page.getByRole('slider')).toHaveCount(2)
    await expect(scale.getByLabel('Real length in centimetres')).toBeVisible()
    // A third click starts again; the keyboard's way is offered then.
    await page.mouse.click(cx, cy + 40)
    await expect(page.getByRole('slider')).toHaveCount(1)

    // The keyboard's way: a line across the middle, an end moved with the arrows, a length.
    await scale
      .getByRole('button', { name: 'Place a line to move with the keyboard' })
      .click()
    // The first end has the focus; Tab goes on to the other.
    await expect(
      page.getByRole('slider', { name: /^Start of the line/ }),
    ).toBeFocused()
    await page.keyboard.press('Tab')
    const end = page.getByRole('slider', { name: /^End of the line/ })
    await expect(end).toBeFocused()
    const before = await end.getAttribute('aria-valuenow')
    await page.keyboard.press('ArrowLeft')
    await expect(end).not.toHaveAttribute('aria-valuenow', before ?? '')
    await scale.getByLabel('Real length in centimetres').fill('300')
    await scale.getByRole('button', { name: 'Apply' }).click()

    await expect(scale).toHaveCount(0)
    await expect(use).not.toHaveAttribute('aria-disabled')
    await expect(page.getByText(/m² inside/)).toBeVisible()
    await use.click()
    await expect(page).toHaveURL(/\/projects\/(?!new)[^/]+$/)
    await expect(page.getByText(/^Draft added: rooms 2/)).toBeVisible()
  })

  test('the draft opens framed on it; zoom, move, fit, and the switch keeps the view', async ({
    page,
    planDrafts,
  }) => {
    await page.goto('/projects/new')
    await choosePicture(page)
    await readThePlan(page)
    await expect(
      page.getByRole('heading', { name: 'Here is the draft' }),
    ).toBeVisible({ timeout: 15_000 })
    const [sent] = planDrafts.sent
    const preview = page.getByTestId('draft-preview')
    const framed = await viewBoxOf(preview)
    // The draft fills the middle of the sheet: the view is smaller than the sheet.
    expect(framed.width).toBeLessThan(sent.width)
    expect(framed.height).toBeLessThan(sent.height)

    const zoom = page.getByRole('group', { name: 'Zoom' })
    await zoom.getByRole('button', { name: 'Zoom in' }).click()
    await expect
      .poll(async () => (await viewBoxOf(preview)).width)
      .toBeLessThan(framed.width)
    await zoom.getByRole('button', { name: 'Fit to the draft' }).click()
    await expect.poll(() => viewBoxOf(preview)).toEqual(framed)

    // Safari's touchpad pinch zooms the view, not the page.
    expect(await safariPinch(preview, [1.2, 1.5])).toBe(true)
    await expect
      .poll(async () => (await viewBoxOf(preview)).width)
      .toBeLessThan(framed.width)
    await zoom.getByRole('button', { name: 'Fit to the draft' }).click()
    await expect.poll(() => viewBoxOf(preview)).toEqual(framed)

    // A drag moves the view.
    const box = await preview.boundingBox()
    if (!box) throw new Error('no preview')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 - 80, box.y + box.height / 2, {
      steps: 5,
    })
    await page.mouse.up()
    await expect
      .poll(async () => (await viewBoxOf(preview)).x)
      .toBeGreaterThan(framed.x)

    // The keys, with the focus on the picture: + zooms in, 0 fits.
    await preview.focus()
    await page.keyboard.press('0')
    await expect.poll(() => viewBoxOf(preview)).toEqual(framed)
    await page.keyboard.press('+')
    await expect
      .poll(async () => (await viewBoxOf(preview)).width)
      .toBeLessThan(framed.width)
    const zoomed = await viewBoxOf(preview)

    // The switch keeps the view.
    await page.getByText('Draft', { exact: true }).click()
    await expect(page.getByRole('radio', { name: 'Draft' })).toBeChecked()
    expect(await viewBoxOf(preview)).toEqual(zoomed)
  })

  test('not a plan: a friendly screen that says the attempt counted', async ({
    page,
    planDrafts,
  }) => {
    planDrafts.outcome = 'not-a-plan'
    await page.goto('/projects/new')
    await choosePicture(page)
    await readThePlan(page)
    await expect(
      page.getByRole('heading', {
        name: 'This doesn’t look like a floor plan',
      }),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      page.getByText('This attempt counts; attempts left: 2.'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Choose another picture' }).click()
    await expect(planCard(page)).toBeVisible()
  })

  test('unavailable while reading: nothing counted, a way to draw by hand', async ({
    page,
    planDrafts,
  }) => {
    planDrafts.outcome = 'unavailable'
    await page.goto('/projects/new')
    await choosePicture(page)
    await readThePlan(page)
    await expect(
      page.getByRole('heading', { name: 'Temporarily unavailable' }),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      page.getByText('No attempt was used.', { exact: false }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'I’ll draw it myself' }).click()
    await expect(page).toHaveURL(/\/projects\/(?!new)[^/]+$/)
  })

  test('refused at the start: nothing is sent', async ({
    page,
    planDrafts,
  }) => {
    planDrafts.refuse = { status: 503, reason: 'unavailable' }
    await page.goto('/projects/new')
    await choosePicture(page)
    await page.getByRole('button', { name: 'Read the plan' }).click()
    await expect(
      page.getByRole('heading', { name: 'Temporarily unavailable' }),
    ).toBeVisible()
    expect(planDrafts.runs).toHaveLength(0)
  })

  test('too many starts in a minute: its own words, nothing counted', async ({
    page,
    planDrafts,
  }) => {
    planDrafts.refuse = { status: 429, reason: 'slow-down' }
    await page.goto('/projects/new')
    await choosePicture(page)
    await page.getByRole('button', { name: 'Read the plan' }).click()
    await expect(
      page.getByRole('heading', { name: 'Too many starts in a minute' }),
    ).toBeVisible()
    await expect(
      page.getByText('nothing was counted', { exact: false }),
    ).toBeVisible()
  })

  test('a tall picture keeps its proportions, so the crop sits on it', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/projects/new')
    await page.getByTestId('picture-file-input').setInputFiles({
      name: 'tall.png',
      mimeType: 'image/png',
      buffer: makePlanPng(300, 900),
    })
    await page.getByRole('button', { name: 'Crop' }).click()
    const box = await page.getByTestId('prepare-frame').boundingBox()
    expect(box).not.toBeNull()
    if (!box) return
    expect(box.height).toBeLessThanOrEqual(720 * 0.7 + 1)
    expect(box.width / box.height).toBeCloseTo(300 / 900, 2)
    // The bottom handle is on the picture's bottom edge.
    const handle = await page
      .getByRole('slider', { name: 'Bottom edge of the crop' })
      .boundingBox()
    expect(handle).not.toBeNull()
    if (handle)
      expect(handle.y + handle.height / 2).toBeCloseTo(box.y + box.height, 0)
  })

  test('the crop: a corner moves two edges, a drag outside draws a new frame', async ({
    page,
  }) => {
    await page.goto('/projects/new')
    await choosePicture(page)
    await page.getByRole('button', { name: 'Crop' }).click()
    const frame = page.getByTestId('crop-frame')
    const box = await frame.boundingBox()
    expect(box).not.toBeNull()
    if (!box) return
    // A drag across the whole picture (there is no crop yet) draws one.
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.25)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5, {
      steps: 5,
    })
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.75, {
      steps: 5,
    })
    await page.mouse.up()
    const left = page.getByRole('slider', { name: 'Left edge of the crop' })
    const top = page.getByRole('slider', { name: 'Top edge of the crop' })
    await expect(left).toHaveAttribute('aria-valuenow', '20')
    await expect(top).toHaveAttribute('aria-valuenow', '25')
    await expect(
      page.getByRole('slider', { name: 'Right edge of the crop' }),
    ).toHaveAttribute('aria-valuenow', '70')
    // The top left corner, with the keyboard, moves the left and the top edge.
    const corner = page.getByRole('button', { name: /^Top left corner/ })
    await corner.focus()
    await page.keyboard.press('Shift+ArrowLeft')
    await page.keyboard.press('ArrowUp')
    await expect(left).toHaveAttribute('aria-valuenow', '10')
    await expect(top).toHaveAttribute('aria-valuenow', '24')
    await expect(corner).toHaveAccessibleName(
      'Top left corner of the crop: 10 % from the left, 24 % from the top',
    )
    // A drag outside the crop draws a new one in its place (the focus may have scrolled).
    const now = await frame.boundingBox()
    if (!now) return
    await page.mouse.move(now.x + now.width * 0.95, now.y + now.height * 0.9)
    await page.mouse.down()
    await page.mouse.move(now.x + now.width * 0.6, now.y + now.height * 0.5, {
      steps: 5,
    })
    await page.mouse.up()
    await expect(left).toHaveAttribute('aria-valuenow', '60')
    await expect(top).toHaveAttribute('aria-valuenow', '50')
  })

  test('a file of another kind is refused before anything is sent', async ({
    page,
  }) => {
    await page.goto('/projects/new')
    await page.getByTestId('picture-file-input').setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not a picture'),
    })
    await expect(planCard(page).getByRole('alert')).toContainText(
      'No attempt was used.',
    )
  })

  test('while reading, a caption over the picture says what the reading is busy with', async ({
    page,
    planDrafts,
  }) => {
    planDrafts.pollsBeforeDone = 1000
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/projects/new')
    await choosePicture(page)
    await readThePlan(page)
    const caption = page.getByTestId('reading-caption')
    // The model thinks first (the stand-in's first answer).
    await expect(caption).toHaveText('Looking at the whole sheet…')
    await expect(page.getByTestId('reading-sweep')).toBeVisible()
    await expect(page.getByRole('status')).toHaveText(
      'Looking at the whole sheet…',
    )
    // Then its answer holds two rooms and a door: the live region says the rooms once.
    await expect(caption).toHaveText('Placing doors and windows…')
    await expect(page.getByRole('status')).toHaveText('Rooms found: 2')
    // Under reduced motion the band does not move: it is not there at all.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.getByTestId('reading-sweep')).toBeHidden()
    await expect(caption).toBeVisible()
  })

  test('the tab closed while reading: the draft waits on the projects page', async ({
    page,
    planDrafts,
  }) => {
    planDrafts.pollsBeforeDone = 1000
    await page.goto('/projects/new')
    await choosePicture(page)
    await readThePlan(page)
    await expect(page).toHaveURL(/\/projects\/new\?draft=/)
    // Gone: the reading finishes meanwhile.
    planDrafts.pollsBeforeDone = 0
    await page.goto('/projects')
    const note = page.getByRole('region', { name: 'Your plan has been read' })
    await expect(note).toBeVisible()
    await note.getByRole('link', { name: 'Check the draft' }).click()
    await expect(
      page.getByRole('heading', { name: 'Here is the draft' }),
    ).toBeVisible({ timeout: 15_000 })
    await page.getByRole('button', { name: 'Use this draft' }).click()
    await expect(page.getByText(/^Draft added: rooms 2/)).toBeVisible()

    // Used: the projects page no longer offers it.
    await page.goto('/projects')
    await expect(
      page.getByRole('button', { name: 'New project' }).first(),
    ).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Your plan has been read' }),
    ).toHaveCount(0)
  })

  test('a PDF: pick the page, then it is read like a picture', async ({
    page,
    planDrafts,
  }) => {
    await page.goto('/projects/new')
    await page.getByTestId('picture-file-input').setInputFiles({
      name: 'flat.pdf',
      mimeType: 'application/pdf',
      buffer: makePlanPdf(2),
    })
    await expect(
      page.getByRole('heading', { name: 'Which page is the plan?' }),
    ).toBeVisible({ timeout: 15_000 })
    // The radios are drawn as the thumbnails: a click on the picked one's card.
    await page.locator('label').filter({ hasText: 'Page 2' }).click()
    await expect(page.getByRole('radio', { name: 'Page 2' })).toBeChecked()
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByText('flat.pdf · page 2 of 2')).toBeVisible()
    await readThePlan(page)
    await expect(
      page.getByRole('heading', { name: 'Here is the draft' }),
    ).toBeVisible({ timeout: 15_000 })
    expect(planDrafts.sent).toHaveLength(1)
  })

  test('a PDF whose plan is a JPEG 2000 picture is drawn, and read like any other', async ({
    page,
  }) => {
    await page.goto('/projects/new')
    await page.getByTestId('picture-file-input').setInputFiles({
      name: 'brochure.pdf',
      mimeType: 'application/pdf',
      buffer: makeJpxPdf(planJp2()),
    })
    await expect(
      page.getByRole('heading', { name: 'Prepare the picture' }),
    ).toBeVisible({ timeout: 15_000 })
    // The plan's dark walls are on the page: the decoder drew the picture.
    const dark = await page
      .getByRole('img', { name: 'Your plan picture, as it will be read' })
      .evaluate(async (element) => {
        const image = element as HTMLImageElement
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        const context = canvas.getContext('2d')
        if (!context) return 0
        context.drawImage(image, 0, 0)
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
        let count = 0
        for (let i = 0; i < data.length; i += 4) if (data[i] < 80) count++
        return count / (canvas.width * canvas.height)
      })
    expect(dark).toBeGreaterThan(0.02)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Read the plan' }),
    ).toBeEnabled()
  })

  test('a PDF with a picture that cannot be drawn is not read: it asks for a screenshot', async ({
    page,
    planDrafts,
  }) => {
    await page.goto('/projects/new')
    await page.getByTestId('picture-file-input').setInputFiles({
      name: 'brochure.pdf',
      mimeType: 'application/pdf',
      buffer: makeJpxPdf(Buffer.from('not a JPEG 2000 picture at all')),
    })
    await expect(
      page.getByRole('heading', { name: 'Prepare the picture' }),
    ).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('alert')).toHaveText(
      'Part of this PDF could not be shown. Take a screenshot of the plan and upload it as a picture.',
    )
    await expect(
      page.getByRole('button', { name: 'Read the plan' }),
    ).toBeDisabled()
    expect(planDrafts.sent).toHaveLength(0)
  })
})

test('feature off: "New project" offers the other two ways, not the picture', async ({
  page,
}) => {
  await page.goto('/projects')
  await page.getByRole('button', { name: 'New project' }).first().click()
  await expect(page).toHaveURL(/\/projects\/new$/)
  await expect(page.getByRole('link', { name: 'Enter the size' })).toBeVisible()
  await expect(planCard(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Open the empty plan' }).click()
  await expect(page).toHaveURL(/\/projects\/(?!new)[^/]+$/)
})

test('no access yet: the card asks for it, drawing by hand stays open', async ({
  page,
  planDrafts,
}) => {
  planDrafts.enabled = true
  await page.goto('/projects/new')
  await expect(
    planCard(page).getByRole('button', { name: 'Ask for access' }),
  ).toBeVisible()
  await expect(page.getByTestId('picture-file-input')).toHaveCount(0)
  await page.getByRole('button', { name: 'Open the empty plan' }).click()
  await expect(page).toHaveURL(/\/projects\/(?!new)[^/]+$/)
})

test('no attempts left: says so, and offers to ask for more', async ({
  page,
  planDrafts,
  aiAccess,
}) => {
  planDrafts.enabled = true
  aiAccess.access = approvedAccess(3)
  await page.goto('/projects/new')
  await expect(planCard(page)).toContainText('You have used all 3 attempts.')
  await expect(
    planCard(page).getByRole('button', { name: 'Need more? Tell us' }),
  ).toBeVisible()
})
