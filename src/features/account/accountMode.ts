import type { SignInMode } from './useSignInForm'

/**
 * Which form `/account` opens on, from its `mode`: "Create account" for `sign-up` (the welcome's
 * primary button), "Sign in" for anything else.
 */
export function accountModeOf(value: unknown): SignInMode {
  return value === 'sign-up' ? 'sign-up' : 'sign-in'
}
