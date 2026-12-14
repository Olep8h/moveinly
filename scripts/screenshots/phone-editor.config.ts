import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config'

// Pictures of the project screen on phones and a tablet (docs/plans/2026-12-12-mobile.md), into
// PHONE_SHOTS_OUT (default: the system's temp folder; not committed). Against the build:
//   pnpm build && E2E_PORT=3301 CI=1 pnpm exec playwright test -c scripts/screenshots/phone-editor.config.ts
export default defineConfig({
  ...base,
  testMatch: 'phone-editor.shots.ts',
  timeout: 90_000,
  projects: [
    { name: 'chromium', use: { ...devices['Pixel 7'] } },
    { name: 'webkit', use: { ...devices['iPhone 13'] } },
  ],
})
