import { m } from '#/paraglide/messages'
import type { AuthFailure } from './session'

/** The shortest password an account can have. */
export const MIN_PASSWORD_LENGTH = 8

/** What the user is told for each way signing in can fail. */
export const FAILURE_TEXT: Record<AuthFailure, () => string> = {
  'wrong-credentials': m.account_error_wrong_credentials,
  'email-taken': m.account_error_email_taken,
  'weak-password': m.account_error_weak_password,
  'invalid-email': m.account_error_invalid_email,
  'email-not-verified': m.account_error_not_verified,
  'wrong-code': m.account_error_wrong_code,
  'not-checked': m.account_error_not_checked,
  'slow-down': m.account_error_slow_down,
  unavailable: m.account_error_unavailable,
  'no-tab-storage': m.account_error_no_tab_storage,
}
