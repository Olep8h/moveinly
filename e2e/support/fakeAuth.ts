import type { Page } from '@playwright/test'

/**
 * Stands in for the auth service: the tests must not create accounts in the real one.
 * One known user; the session lives in this object, as the cookie would in the browser.
 */
export async function fakeAuth(page: Page) {
  const state = {
    signedIn: false,
    codesSent: 0,
    password: 'correct horse',
    signOutFails: false,
  }
  const user = { id: 'user-1', name: 'Ann', email: 'ann@example.com' }
  await page.route('**/api/auth/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace(/^.*\/api\/auth\//, '')
    const body = route.request().postDataJSON() as Record<string, string> | null
    if (path === 'get-session') {
      // Back from Google: the one-time token in the address becomes the session.
      if (url.searchParams.get('neon_auth_session_verifier') === 'from-google')
        state.signedIn = true
      return route.fulfill({
        json: state.signedIn ? { user, session: {} } : null,
      })
    }
    if (path === 'sign-in/social') {
      // Google, then the service, send the browser back to the address it was given, with the token.
      const back = new URL(body?.callbackURL ?? `${url.origin}/account`)
      back.searchParams.set('neon_auth_session_verifier', 'from-google')
      return route.fulfill({ json: { url: back.href, redirect: true } })
    }
    if (path === 'email-otp/send-verification-otp') {
      state.codesSent += 1
      return route.fulfill({ json: { success: true } })
    }
    if (path === 'email-otp/verify-email') {
      if (body?.otp !== '123456')
        return route.fulfill({ status: 400, json: { code: 'INVALID_OTP' } })
      state.signedIn = true
      return route.fulfill({ json: { user } })
    }
    if (path === 'sign-in/email' && body?.email === 'unconfirmed@example.com') {
      state.codesSent += 1
      return route.fulfill({
        status: 403,
        json: { code: 'EMAIL_NOT_VERIFIED' },
      })
    }
    if (path === 'sign-in/email') {
      if (body?.email === user.email && body.password === state.password) {
        state.signedIn = true
        return route.fulfill({ json: { user } })
      }
      return route.fulfill({
        status: 401,
        json: { code: 'INVALID_EMAIL_OR_PASSWORD' },
      })
    }
    if (path === 'sign-up/email') {
      if (body?.email === user.email)
        return route.fulfill({
          status: 422,
          json: { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' },
        })
      // A new account is not signed in until its address is confirmed.
      // The server sends the code itself.
      state.codesSent += 1
      return route.fulfill({ json: { user, token: null } })
    }
    if (path === 'forget-password/email-otp')
      return route.fulfill({ json: { success: true } })
    if (path === 'email-otp/reset-password') {
      if (body?.otp !== '123456')
        return route.fulfill({ status: 400, json: { code: 'INVALID_OTP' } })
      state.password = body.password
      return route.fulfill({ json: { success: true } })
    }
    if (path === 'sign-out') {
      if (state.signOutFails)
        return route.fulfill({
          status: 503,
          json: { code: 'AUTH_UNAVAILABLE' },
        })
      state.signedIn = false
      return route.fulfill({ json: { success: true } })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  return state
}
