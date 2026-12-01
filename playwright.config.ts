import { defineConfig, devices } from '@playwright/test'

// E2E_PORT lets a second run happen while something else holds port 3000.
const port = Number(process.env.E2E_PORT ?? 3000)
const isCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // One worker in CI: the private repository's runner has 2 vCPUs, and two workers starved WebKit
  // (it draws the canvas at 2x in software on Linux; every click took seconds, 2026-12-01).
  // Each browser has its own job, side by side, so one worker is still about 10 minutes.
  workers: isCI ? 1 : undefined,
  // In CI: annotations on the commit, plus an HTML report uploaded when a test fails.
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
    // The catalogue's motion is off under reduced motion: tests see the end state at once.
    reducedMotion: 'reduce',
  },
  // `pnpm test:e2e` runs all three; `--project=chromium` (or firefox, webkit) runs one.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: isCI ? 'pnpm start' : 'pnpm dev',
    url: `http://localhost:${port}`,
    reuseExistingServer: !isCI,
    env: { PORT: String(port) },
  },
})
