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
      // Nor to the storage of plan images.
      await page.route('**/api/images/**', (route) =>
        route.fulfill({ status: 404, json: { status: 'not-found' } }),
      )
      // Nor to the taste profile: nobody is signed in.
      await page.route('**/api/taste**', (route) =>
        route.fulfill({ status: 401, json: { status: 'signed-out' } }),
      )
      // Nor to Cloudflare's check that a person is at the form: the forms must work without it.
      await page.route('https://challenges.cloudflare.com/**', (route) =>
        route.abort(),
      )
      await use(undefined)
    },
    { auto: true },
  ],
})

export { expect }
