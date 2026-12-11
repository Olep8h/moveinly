// Photographs the link preview card (`ogCard.ts`) in each language into `public/og/`:
// `pnpm og:images [--out <dir>]`. Chromium from Playwright, already a dependency of the e2e tests.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { ogCardHtml } from './ogCard'
import type { OgLocale } from './ogCard'

const LOCALES: ReadonlyArray<OgLocale> = ['en', 'cs']
const outAt = process.argv.indexOf('--out')
const out = outAt === -1 ? 'public/og' : process.argv[outAt + 1]

mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
for (const locale of LOCALES) {
  await page.setContent(ogCardHtml(locale))
  await page.evaluate(() => document.fonts.ready)
  const file = join(out, `moveinly-${locale}.png`)
  await page.screenshot({ path: file, type: 'png' })
  console.log(file)
}
await browser.close()
