// A1 (owner, 2026-12-05): how long from a click on a project's card to the editor's canvas, on a
// production build, with the CPU 4x slower and a slow 4G network (`MEASURE_NETWORK=off`: a fast
// line), as the M4 measurement. The pointer rests on the card for 300 ms first, as a person's does.
// Run (after a build):
//   MEASURE_LABEL=<name> E2E_PORT=3116 CI=1 pnpm exec playwright test -c scripts/measure/playwright.config.ts projectOpen
// It writes docs/reviews/motion-measure/open-<name>.json and prints the medians.
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from '../../e2e/fixtures'
import { largeApartment } from '../../src/domain/plan/apartment.fixture'

const RUNS = Number(process.env.MEASURE_RUNS ?? 7)
const LABEL = process.env.MEASURE_LABEL ?? 'local'
const OUT = fileURLToPath(
  new URL('../../docs/reviews/motion-measure/', import.meta.url),
)

interface Sample {
  /** The editor's name field is there (the screen has changed). */
  editor: number
  /** The canvas element is there (Konva has drawn the plan). */
  canvas: number
}
const samples: Sample[] = []

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? null

test.describe('a project opens from its card', () => {
  test.skip(Boolean(process.env.MEASURE_URL), 'the editor needs an account')
  test.use({ account: 'signed-in' })
  test.use({
    accountProjects: [
      {
        id: 'measure-flat',
        name: 'Large flat',
        plan: largeApartment() as unknown as Record<string, unknown>,
        revision: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ],
  })

  for (let run = 1; run <= RUNS; run++)
    test(`run ${run}`, async ({ page }) => {
      await page.addInitScript(() => {
        const seen = { click: 0, editor: 0, canvas: 0 }
        Object.assign(window, { __open: seen })
        document.addEventListener(
          'click',
          (event) => {
            if (
              event.target instanceof Element &&
              event.target.closest('[data-project] a')
            )
              seen.click = performance.now()
          },
          true,
        )
        new MutationObserver(() => {
          if (!seen.click) return
          if (
            !seen.editor &&
            document.querySelector('[data-testid="project-name"]')
          )
            seen.editor = performance.now()
          if (
            !seen.canvas &&
            document.querySelector('[data-testid="editor-canvas"] canvas')
          )
            seen.canvas = performance.now()
        }).observe(document, { subtree: true, childList: true })
      })
      await page.goto('/projects')
      const open = page.getByRole('link', { name: 'Open Large flat' })
      await expect(open).toBeVisible()
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      // MEASURE_NETWORK=off: a fast line (only the CPU is slowed).
      if (process.env.MEASURE_NETWORK !== 'off')
        await cdp.send('Network.enable')
      if (process.env.MEASURE_NETWORK !== 'off')
        await cdp.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: 150,
          downloadThroughput: (1.6 * 1024 * 1024) / 8,
          uploadThroughput: (750 * 1024) / 8,
        })
      await open.hover()
      await page.waitForTimeout(300)
      await open.click()
      await expect(
        page.locator('[data-testid="editor-canvas"] canvas').first(),
      ).toBeAttached({ timeout: 60_000 })
      const seen = await page.evaluate(
        () => (window as unknown as { __open: Record<string, number> }).__open,
      )
      samples.push({
        editor: Math.round(seen.editor - seen.click),
        canvas: Math.round(seen.canvas - seen.click),
      })
    })

  test.afterAll(() => {
    if (samples.length === 0) return
    const summary = {
      label: LABEL,
      runs: samples.length,
      editorMs: median(samples.map((sample) => sample.editor)),
      canvasMs: median(samples.map((sample) => sample.canvas)),
    }
    mkdirSync(OUT, { recursive: true })
    writeFileSync(
      `${OUT}open-${LABEL}.json`,
      `${JSON.stringify({ ...summary, samples }, null, 2)}\n`,
    )
    console.log(JSON.stringify(summary))
  })
})
