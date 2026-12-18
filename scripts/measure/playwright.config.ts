import { defineConfig, devices } from '@playwright/test'

// M4 of the motion plan (`docs/plans/2026-12-04-motion-and-first-impression.md`, "Measurement"):
// lab Core Web Vitals and JS weight of the home page and the editor, on a production build, with a
// slow phone's CPU and network. Not part of the e2e suite. Build first, then:
//   CLOUDFLARE_ENV=preview pnpm build
//   MEASURE_LABEL=<name> E2E_PORT=3116 CI=1 pnpm exec playwright test -c scripts/measure/playwright.config.ts
// It writes docs/reviews/motion-measure/<name>.json and prints a table.
const port = Number(process.env.E2E_PORT ?? 3000)
const isCI = Boolean(process.env.CI)
// MEASURE_URL measures a deployed site instead (the home page only: the editor needs an account),
// with Cloudflare's own compression; the local server sends HTML and CSS uncompressed.
const remote = process.env.MEASURE_URL

export default defineConfig({
  testDir: '.',
  testMatch: '*.measure.ts',
  workers: 1,
  timeout: 300_000,
  reporter: 'list',
  use: {
    baseURL: remote ?? `http://localhost:${port}`,
    // The motion is part of what is measured (MEASURE_MOTION=reduce measures without it).
    reducedMotion:
      process.env.MEASURE_MOTION === 'reduce' ? 'reduce' : 'no-preference',
    locale: 'en-US',
    // A visit of ours, not a guest's: the server leaves it out of the guest counts (`isOurCheck`).
    extraHTTPHeaders: { 'x-moveinly-check': '1' },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: remote
    ? undefined
    : {
        command: isCI ? 'pnpm start' : 'pnpm dev',
        url: `http://localhost:${port}`,
        reuseExistingServer: !isCI,
        env: { PORT: String(port) },
        cwd: '../..',
      },
})
