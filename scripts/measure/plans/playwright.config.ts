import { defineConfig, devices } from '@playwright/test'

// S0: opens each traced truth in the editor (a test sign-in, as in e2e: no real account, no database)
// and takes a picture of it. Not part of the e2e suite. Against a build on E2E_PORT:
//   pnpm build && MEASURE_DATASET=<dataset> E2E_PORT=3115 CI=1 pnpm exec playwright test -c scripts/measure/plans/playwright.config.ts
const port = Number(process.env.E2E_PORT ?? 3000)
const isCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: '.',
  testMatch: '*.shots.ts',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    reducedMotion: 'reduce',
    locale: 'en-US',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1600, height: 1000 },
      },
    },
  ],
  webServer: {
    command: isCI ? 'pnpm start' : 'pnpm dev',
    url: `http://localhost:${port}`,
    reuseExistingServer: !isCI,
    env: { PORT: String(port) },
    cwd: '../../..',
  },
})
