import { expect, test } from './fixtures'
import { watchLayoutShifts } from './support/layoutShifts'

// Until Inter arrives the text is set in `Inter Fallback` (`src/styles.css`): Arial or its metric
// twins, scaled to Inter, so the swap does not move a line. The system font after it differs by
// OS (close to Inter on macOS, the much wider DejaVu Sans on Linux), so the test makes it a wide
// one everywhere: without the fallback that is what the page shows until Inter comes.
const WIDE_SYSTEM_FONT = "Verdana, 'DejaVu Sans', sans-serif"
const FONT_DELAY_MS = 500

for (const path of ['/', '/cs'])
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 400, height: 860 },
  ])
    test(`${path}: nothing moves when Inter arrives late (${viewport.width} px)`, async ({
      page,
      browserName,
    }) => {
      test.skip(
        browserName !== 'chromium',
        'Layout shifts are reported in Chromium only.',
      )
      await page.setViewportSize(viewport)
      const shifts = await watchLayoutShifts(page)
      await page.route(/\/[^/]*styles[^/]*\.css/, async (route) => {
        const response = await route.fetch()
        const body = (await response.text()).replace(
          /ui-sans-serif,\s*system-ui,\s*sans-serif/g,
          WIDE_SYSTEM_FONT,
        )
        await route.fulfill({ response, body })
      })
      let fontRequests = 0
      await page.route('**/*.woff2', async (route) => {
        fontRequests += 1
        await new Promise((resolve) => setTimeout(resolve, FONT_DELAY_MS))
        await route.fallback()
      })

      await page.goto(path)
      const fontsReady = await shifts.fontsReady()
      expect(fontRequests).toBeGreaterThan(0)
      expect(
        await page.evaluate(() =>
          [...document.fonts].some(
            (face) =>
              face.family.replaceAll('"', '') === 'Inter Variable' &&
              face.status === 'loaded',
          ),
        ),
      ).toBe(true)
      const { total, entries } = await shifts.read(0, fontsReady)
      expect(total, JSON.stringify(entries, null, 2)).toBeLessThan(0.01)
    })

// The faces the title needs are fetched with the page, with the stylesheet's own request mode, so
// each is downloaded once: Latin everywhere, Latin Extended (ě, ř, č) for Czech only.
for (const { path, faces } of [
  { path: '/', faces: ['latin'] },
  { path: '/cs', faces: ['latin', 'latin-ext'] },
])
  test(`${path}: preloads the faces its title needs, each fetched once`, async ({
    page,
  }) => {
    await page.goto(path)
    const preloads = await page
      .locator('link[rel="preload"][as="font"]')
      .evaluateAll((links) =>
        links.map((link) => (link as HTMLLinkElement).href),
      )
    expect(
      preloads.map(
        (href) => /inter-(.+)-wght-normal-[^/]+\.woff2$/.exec(href)?.[1],
      ),
    ).toEqual(faces)
    await page.evaluate(() => document.fonts.ready)
    for (const href of preloads)
      expect(
        await page.evaluate(
          (url) => performance.getEntriesByName(url).length,
          href,
        ),
        href,
      ).toBe(1)
  })
