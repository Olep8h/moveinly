import { defineConfig, devices } from '@playwright/test'

// E2E_PORT lets a second run happen while something else holds port 3000.
const port = Number(process.env.E2E_PORT ?? 3000)
const isCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // In CI: annotations on the commit, plus an HTML report uploaded when a test fails.
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
  },
  // `pnpm test:e2e` runs all three; `--project=chromium` (or firefox, webkit) runs one.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        // The CI runner has no GPU: headless Firefox turns WebGL off unless told to use the
        // software renderer, and the 3D view cannot start.
        launchOptions: {
          firefoxUserPrefs: {
            'webgl.force-enabled': true,
            'webgl.disabled': false,
          },
        },
      },
    },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: isCI ? 'pnpm start' : 'pnpm dev',
    url: `http://localhost:${port}`,
    reuseExistingServer: !isCI,
    env: { PORT: String(port) },
  },
})
