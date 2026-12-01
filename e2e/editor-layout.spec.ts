import { expect, test } from './fixtures'
import type { Locator, Page } from '@playwright/test'

// Projects live in an account: the editor needs one.
test.use({ account: 'signed-in' })

type Box = { x: number; y: number; width: number; height: number }

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  if (!box) throw new Error(`${String(locator)} has no box`)
  return box
}

/** Fails when two of the named things share a pixel, or one sticks out of the window. */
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
      expect(overlap(box, otherBox), `${name} overlaps ${other}`).toBe(false)
  }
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
  },
]

for (const width of [768, 900, 1024, 1280, 1536]) {
  for (const words of LOCALES) {
    test(`at ${width} px (${words.prefix || '/'}), nothing in the header or over the plan covers anything else`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(`${words.prefix}/editor`)
      await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
      const header = page.getByRole('banner')
      const gettingStarted = header.getByRole('button', {
        name: words.gettingStarted,
      })
      await expect(gettingStarted).toBeVisible()
      await expect(page.getByTestId('save-status')).toBeVisible()
      await expectApart(page, {
        back: header.getByRole('link', { name: words.back }),
        name: page.getByTestId('project-name'),
        view: header.getByRole('group', { name: words.view }),
        gettingStarted,
        saved: page.getByTestId('save-status'),
        export: header.getByRole('button', { name: words.exportFile }),
        language: header.getByRole('navigation', { name: words.language }),
      })

      // The furniture is folded under 1024 px and open from there on: under the toolbar either way.
      const furniture =
        width < 1024
          ? page.getByRole('button', { name: words.showFurniture })
          : page.getByRole('region', { name: words.furniture, exact: true })
      await expect(furniture).toBeVisible()
      await expectApart(page, {
        tools: page.getByRole('group', { name: words.tools, exact: true }),
        furniture,
      })
    })
  }
}
