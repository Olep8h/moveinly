import { expect, test } from './fixtures'
import type { Locator, Page } from '@playwright/test'

// Projects live in an account: the editor needs one.
test.use({ account: 'signed-in' })

type Box = { x: number; y: number; width: number; height: number }

/** The least room between two things side by side (a hair less for rounding). */
const GAP = 8
const SLACK = 0.5

const apart = (a: Box, b: Box) =>
  a.x + a.width + GAP - SLACK <= b.x ||
  b.x + b.width + GAP - SLACK <= a.x ||
  a.y + a.height + GAP - SLACK <= b.y ||
  b.y + b.height + GAP - SLACK <= a.y

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  if (!box) throw new Error(`${String(locator)} has no box`)
  return box
}

/**
 * Fails when two of the named things are closer than `GAP` (or share a pixel), or one sticks
 * out of the window.
 */
async function expectApart(page: Page, things: Record<string, Locator>) {
  const width = page.viewportSize()?.width ?? 0
  const boxes = await Promise.all(
    Object.entries(things).map(
      async ([name, locator]) => [name, await boxOf(locator)] as const,
    ),
  )
  for (const [i, [name, box]] of boxes.entries()) {
    expect(box.x, `${name} starts in the window`).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width, `${name} ends in the window`).toBeLessThanOrEqual(
      width,
    )
    for (const [other, otherBox] of boxes.slice(i + 1))
      expect(
        apart(box, otherBox),
        `${name} is at least ${GAP} px from ${other}`,
      ).toBe(true)
  }
}

/**
 * Lets a test hold or refuse the project's writes to the browser database: `hold` leaves a save
 * waiting for good ("Saving…"), `fail` makes it fail ("Not saved" and "Try again").
 */
async function controlSaves(page: Page) {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore['put']>
    ) {
      const mode = (window as { __saves?: string }).__saves
      if (this.name === 'projects' && mode === 'fail')
        throw new DOMException('Refused by the test', 'UnknownError')
      // A request that never answers: the save goes on waiting.
      if (this.name === 'projects' && mode === 'hold') return {} as IDBRequest
      return put.apply(this, args)
    }
  })
  return (mode: 'hold' | 'fail') =>
    page.evaluate((value) => {
      ;(window as { __saves?: string }).__saves = value
    }, mode)
}

const LOCALES = [
  {
    prefix: '',
    back: 'All projects',
    view: 'View',
    gettingStarted: /^Getting started/,
    exportFile: 'Export to file',
    language: 'Language',
    tools: 'Tools',
    showFurniture: 'Show furniture',
    furniture: 'Furniture',
    saving: 'Saving…',
    retry: 'Try again',
  },
  {
    prefix: '/cs',
    back: 'Všechny projekty',
    view: 'Zobrazení',
    gettingStarted: /^Začínáme/,
    exportFile: 'Exportovat do souboru',
    language: 'Jazyk',
    tools: 'Nástroje',
    showFurniture: 'Zobrazit nábytek',
    furniture: 'Nábytek',
    saving: 'Ukládání…',
    retry: 'Zkusit znovu',
  },
]

for (const width of [768, 900, 1024, 1280, 1536]) {
  for (const words of LOCALES) {
    test(`at ${width} px (${words.prefix || '/'}), nothing in the header or over the plan covers anything else`, async ({
      page,
    }) => {
      const setSaves = await controlSaves(page)
      await page.setViewportSize({ width, height: 800 })
      await page.goto(`${words.prefix}/editor`)
      await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
      const header = page.getByRole('banner')
      const gettingStarted = header.getByRole('button', {
        name: words.gettingStarted,
      })
      await expect(gettingStarted).toBeVisible()
      await expect(page.getByTestId('save-status')).toBeVisible()
      // The logo: the small wordmark from 1024 px up, the symbol below.
      await expect(
        header
          .getByRole('link', { name: 'moveinly', exact: true })
          .locator('svg:visible'),
      ).toHaveCount(1)
      const headerParts = (saveStatus: Locator) => ({
        logo: header.getByRole('link', { name: 'moveinly', exact: true }),
        back: header.getByRole('link', { name: words.back }),
        name: page.getByTestId('project-name'),
        view: header.getByRole('group', { name: words.view }),
        gettingStarted,
        saveStatus,
        shopping: header.getByTestId('shopping-open'),
        export: header.getByRole('button', { name: words.exportFile }),
        language: header.getByRole('navigation', { name: words.language }),
      })
      await expectApart(page, headerParts(page.getByTestId('save-status')))

      // The save fails: "Not saved" and its "Try again" take more room.
      await setSaves('fail')
      await page.getByTestId('project-name').fill('Flat')
      await page.getByTestId('project-name').press('Enter')
      const failed = header.getByRole('alert')
      await expect(
        failed.getByRole('button', { name: words.retry }),
      ).toBeVisible()
      await expectApart(page, headerParts(failed))

      // Tried again, and the save is still under way.
      await setSaves('hold')
      await failed.getByRole('button', { name: words.retry }).click()
      await expect(page.getByTestId('save-status')).toHaveText(words.saving)
      await expectApart(page, headerParts(page.getByTestId('save-status')))

      // The furniture is folded under 1024 px and open from there on: under the toolbar either way,
      // and once opened as well.
      const tools = page.getByRole('group', { name: words.tools, exact: true })
      const furniture = page.getByRole('tabpanel', {
        name: words.furniture,
        exact: true,
      })
      if (width < 1024) {
        const show = page.getByRole('button', { name: words.showFurniture })
        await expect(show).toBeVisible()
        await expectApart(page, { tools, furniture: show })
        await show.click()
      }
      await expect(furniture).toBeVisible()
      await expectApart(page, { tools, furniture })
    })
  }
}

for (const width of [768, 900, 1024, 1280]) {
  test(`at ${width} px in Czech, a long sum in two currencies leaves the header apart`, async ({
    page,
  }) => {
    const setSaves = await controlSaves(page)
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/cs/editor')
    await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
    const header = page.getByRole('banner')
    const shopping = header.getByTestId('shopping-open')
    const parts = (saveStatus: Locator) => ({
      logo: header.getByRole('link', { name: 'moveinly', exact: true }),
      back: header.getByRole('link', { name: 'Všechny projekty' }),
      name: page.getByTestId('project-name'),
      view: header.getByRole('group', { name: 'Zobrazení' }),
      gettingStarted: header.getByRole('button', { name: /^Začínáme/ }),
      saveStatus,
      shopping,
      export: header.getByRole('button', { name: 'Exportovat do souboru' }),
      language: header.getByRole('navigation', { name: 'Jazyk' }),
    })
    await shopping.click()
    const list = page.getByRole('dialog', { name: 'Nákupní seznam' })
    const form = page.getByRole('dialog', { name: /zboží/i })
    for (const [name, price, currency] of [
      ['Pohovka', '125999.80', 'CZK'],
      ['Lampa', '4.5', 'EUR'],
    ]) {
      await list.getByTestId('shopping-add').click()
      await form.getByLabel('Název').fill(name)
      await form.getByLabel('Cena').fill(price)
      await form.getByLabel('Měna').selectOption(currency)
      await form.getByTestId('product-submit').click()
      await expect(form).toBeHidden()
    }
    await page.keyboard.press('Escape')
    await expect(list).toBeHidden()
    // The whole sum and "+1" from 1280 px; under it the short sum.
    await expect(shopping).toHaveText(
      width >= 1280 ? /\s125\s999,80\s?Kč \+1$/ : /\s126\stis\.\sKč$/,
      { useInnerText: true },
    )
    // The name is what is in sight (WCAG 2.5.3); the title keeps the exact sums.
    await expect(shopping).toHaveAccessibleName(
      width >= 1280
        ? /^Nákupní seznam 125\s999,80\s?Kč \+1$/
        : /^Nákupní seznam 126\stis\.\sKč$/,
    )
    await expect(shopping).toHaveAttribute('title', /125\s999,80\s?Kč/)
    await expectApart(page, parts(page.getByTestId('save-status')))

    await setSaves('fail')
    await page.getByTestId('project-name').fill('Byt')
    await page.getByTestId('project-name').press('Enter')
    const failed = header.getByRole('alert')
    await expect(
      failed.getByRole('button', { name: 'Zkusit znovu' }),
    ).toBeVisible()
    // The failure is in sight in the save status itself at every width (owner, 2026-12-03: the
    // cart alone is fine only so): its mark, its title, and its words from 1024 px.
    await expect(failed.locator('svg').first()).toBeVisible()
    await expect(failed).toHaveAttribute('title', 'Neuloženo')
    if (width >= 1024)
      await expect(failed.getByText('Neuloženo', { exact: true })).toBeVisible()
    // Under 1280 px the failed save takes the room of the sum: the cart alone, named by its words;
    // the exact sums stay in the title.
    await expect(shopping).toHaveAccessibleName(
      width >= 1280
        ? /^Nákupní seznam 125\s999,80\s?Kč \+1$/
        : 'Nákupní seznam',
    )
    await expect(shopping).toHaveAttribute('title', /125\s999,80\s?Kč/)
    await expectApart(page, parts(failed))
  })
}

test('under 1024 px, what is shown as a mark alone keeps its words in its name and its title', async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 800 })
  await page.goto('/editor')
  await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
  const header = page.getByRole('banner')
  // Only the count is in sight: the name says it too, the title says what it counts.
  const gettingStarted = header.getByRole('button', {
    name: 'Getting started 1/5',
    exact: true,
  })
  await expect(gettingStarted).toHaveText('1/5', { useInnerText: true })
  await expect(gettingStarted).toHaveAttribute(
    'title',
    'Getting started, 1 of 5 done',
  )
  await expect(page.getByTestId('save-status')).toHaveAttribute(
    'title',
    'Saved',
  )
  await expect(
    header.getByRole('button', { name: 'Export to file' }),
  ).toHaveAttribute(
    'title',
    'Export to file. The plan image is included in the file, unless it is larger than 5 MB.',
  )
})
