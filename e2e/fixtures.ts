import { test as base, expect } from '@playwright/test'

/**
 * The tests never talk to the real auth service: by default nobody is signed in. A test that
 * needs a session registers its own routes for `/api/auth/**`, which take precedence.
 */
export const test = base.extend<{ signedOut: undefined }>({
  signedOut: [
    async ({ page }, use) => {
      await page.route('**/api/auth/**', (route) =>
        route.request().url().endsWith('/get-session')
          ? route.fulfill({ json: null })
          : route.fulfill({ status: 503, json: { code: 'AUTH_UNAVAILABLE' } }),
      )
      await use(undefined)
    },
    { auto: true },
  ],
})

export { expect }
