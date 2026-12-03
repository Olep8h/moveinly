import { defineConfig, devices } from '@playwright/test'

// The owner's screenshots of loading, error and empty states (docs/reviews/2026-12-03-states):
// not part of the e2e suite. Against the production build on E2E_PORT (build first):
//   pnpm build && E2E_PORT=3112 CI=1 pnpm exec playwright test -c scripts/screenshots/playwright.config.ts
// Without CI it reuses a server already on E2E_PORT (a dev server, say).
const port = Number(process.env.E2E_PORT ?? 3000)
const isCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: '.',
  testMatch: 'states.shots.ts',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    // Still pictures: the shimmer rests, the panels do not slide.
    reducedMotion: 'reduce',
    viewport: { width: 1280, height: 800 },
    locale: 'en-US',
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
  webServer: {
    command: isCI ? 'pnpm start' : 'pnpm dev',
    url: `http://localhost:${port}`,
    reuseExistingServer: !isCI,
    env: { PORT: String(port) },
    cwd: '../..',
  },
})
