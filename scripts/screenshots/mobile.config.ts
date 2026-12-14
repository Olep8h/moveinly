import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config'

// The mobile layout audit (docs/reviews/2026-12-12-mobile-audit.md): not part of the e2e suite.
// Chromium with mobile emulation at every width, WebKit at 390 only (see mobile.shots.ts).
// Against the production build on E2E_PORT (build first):
//   pnpm build && E2E_PORT=3141 CI=1 pnpm exec playwright test -c scripts/screenshots/mobile.config.ts
export default defineConfig({
  ...base,
  testMatch: 'mobile.shots.ts',
  timeout: 90_000,
  projects: [
    { name: 'chromium', use: { ...devices['Pixel 7'] } },
    { name: 'webkit', use: { ...devices['iPhone 14'] } },
  ],
})
