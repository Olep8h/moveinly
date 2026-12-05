// Lab vitals for M4 (see playwright.config.ts here). Each page is loaded cold RUNS times with the
// CPU 4x slower and a slow 4G network; LCP and CLS come from the page's own PerformanceObserver,
// INP is the longest event of one real interaction (a step picked on the home page, a room added
// in the editor), JS is what the page loaded (decoded bytes) and those files gzipped from dist.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { expect, test } from '../../e2e/fixtures'
import { largeApartment } from '../../src/domain/plan/apartment.fixture'
import type { Page } from '@playwright/test'

const RUNS = Number(process.env.MEASURE_RUNS ?? 5)
const LABEL = process.env.MEASURE_LABEL ?? 'local'
const OUT = fileURLToPath(
  new URL('../../docs/reviews/motion-measure/', import.meta.url),
)
const DIST = fileURLToPath(new URL('../../dist/client', import.meta.url))

interface Sample {
  lcp: number | null
  lcpElement: string | null
  cls: number
  inp: number | null
  jsDecoded: number
  /** Null for a deployed site: the files gzipped from this build's dist would be another build's. */
  jsGzip: number | null
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted.length === 0 ? null : sorted[Math.floor(sorted.length / 2)]
}

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  // Slow 4G, as Lighthouse's mobile: 150 ms, 1.6 Mbit/s down, 750 kbit/s up.
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  })
}

async function observe(page: Page) {
  // A measurement is not a visit: Cloudflare Web Analytics' beacon is never loaded.
  await page.route('**/static.cloudflareinsights.com/**', (route) =>
    route.abort(),
  )
  await page.addInitScript(() => {
    const vitals = {
      lcp: null as number | null,
      lcpElement: null as string | null,
      cls: 0,
      events: [] as number[],
    }
    Object.assign(window, { __vitals: vitals })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        vitals.lcp = entry.startTime
        const element = (entry as unknown as { element: Element | null })
          .element
        vitals.lcpElement = element
          ? `${element.tagName.toLowerCase()} "${element.textContent.trim().slice(0, 40)}"`
          : null
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as unknown as {
          value: number
          hadRecentInput: boolean
        }
        if (!shift.hadRecentInput) vitals.cls += shift.value
      }
    }).observe({ type: 'layout-shift', buffered: true })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const event = entry as unknown as {
          interactionId?: number
          duration: number
        }
        if (event.interactionId) vitals.events.push(event.duration)
      }
    }).observe({
      type: 'event',
      buffered: true,
      durationThreshold: 16,
    } as PerformanceObserverInit)
  })
}

async function read(page: Page): Promise<Sample> {
  const result = await page.evaluate(() => {
    const vitals = (
      window as unknown as {
        __vitals: {
          lcp: number | null
          lcpElement: string | null
          cls: number
          events: number[]
        }
      }
    ).__vitals
    const scripts = performance
      .getEntriesByType('resource')
      .filter(
        (entry) =>
          (entry as PerformanceResourceTiming).initiatorType === 'script' ||
          entry.name.endsWith('.js'),
      )
      .map((entry) => ({
        path: new URL(entry.name).pathname,
        decoded: (entry as PerformanceResourceTiming).decodedBodySize,
      }))
    return { ...vitals, scripts }
  })
  const gzip = result.scripts.reduce((sum, script) => {
    try {
      return sum + gzipSync(readFileSync(`${DIST}${script.path}`)).length
    } catch {
      return sum
    }
  }, 0)
  return {
    lcp: result.lcp,
    lcpElement: result.lcpElement,
    cls: result.cls,
    inp: result.events.length > 0 ? Math.max(...result.events) : null,
    jsDecoded: result.scripts.reduce((sum, script) => sum + script.decoded, 0),
    jsGzip: process.env.MEASURE_URL ? null : gzip,
  }
}

const results: Record<string, Sample[]> = {}

async function measure(
  name: string,
  page: Page,
  run: (page: Page) => Promise<void>,
) {
  for (let index = 0; index < RUNS; index++) {
    await page.context().clearCookies()
    await throttle(page)
    await observe(page)
    await run(page)
    // Settled: the home page's reveal (4.1 s) and the editor's first draw are over.
    await page.waitForTimeout(5000)
    ;(results[name] ??= []).push(await read(page))
    await page.goto('about:blank')
  }
}

function summary() {
  return Object.fromEntries(
    Object.entries(results).map(([name, samples]) => [
      name,
      {
        runs: samples.length,
        lcpMs: median(
          samples.flatMap((s) => (s.lcp === null ? [] : [Math.round(s.lcp)])),
        ),
        cls: median(samples.map((s) => Math.round(s.cls * 1000) / 1000)),
        inpMs: median(
          samples.flatMap((s) => (s.inp === null ? [] : [Math.round(s.inp)])),
        ),
        jsKbDecoded: median(samples.map((s) => Math.round(s.jsDecoded / 1024))),
        jsKbGzip: median(
          samples.flatMap((s) =>
            s.jsGzip === null ? [] : [Math.round(s.jsGzip / 1024)],
          ),
        ),
      },
    ]),
  )
}

test.describe.configure({ mode: 'serial' })

test('the home page, its first screen and one step picked', async ({
  page,
}) => {
  await measure('home', page, async (tab) => {
    await tab.goto('/')
    await expect(tab.getByRole('heading', { level: 1 })).toBeVisible()
    await tab.waitForTimeout(1500)
    await tab
      .getByRole('list', { name: 'Six steps' })
      .getByRole('button')
      .nth(3)
      .click()
  })
})

test.describe('signed in', () => {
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

  test('the editor with a large flat, and a room added', async ({ page }) => {
    await measure('editor', page, async (tab) => {
      await tab.goto('/projects/measure-flat')
      const canvas = tab.getByRole('application', {
        name: 'Floor plan canvas',
      })
      await expect(tab.locator('canvas').first()).toBeVisible({
        timeout: 60_000,
      })
      await tab.waitForTimeout(1500)
      await canvas.focus()
      await tab.keyboard.press('r')
      await tab.keyboard.press('Enter')
    })
  })
})

test.afterAll(() => {
  const data = {
    label: LABEL,
    at: new Date().toISOString(),
    runs: RUNS,
    pages: summary(),
    samples: results,
  }
  mkdirSync(OUT, { recursive: true })
  writeFileSync(`${OUT}${LABEL}.json`, `${JSON.stringify(data, null, 2)}\n`)
  console.log(JSON.stringify(data.pages, null, 2))
})
