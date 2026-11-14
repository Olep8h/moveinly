import { describe, expect, it } from 'vitest'
import { authFailureOf } from './session'

describe('authFailureOf', () => {
  it('reads the codes the auth service answers with', () => {
    expect(authFailureOf(401, 'INVALID_EMAIL_OR_PASSWORD')).toBe(
      'wrong-credentials',
    )
    expect(authFailureOf(422, 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL')).toBe(
      'email-taken',
    )
    expect(authFailureOf(400, 'PASSWORD_TOO_SHORT')).toBe('weak-password')
    expect(authFailureOf(400, 'INVALID_EMAIL')).toBe('invalid-email')
    expect(authFailureOf(429, 'ANYTHING')).toBe('slow-down')
    expect(authFailureOf(403, 'EMAIL_NOT_VERIFIED')).toBe('email-not-verified')
    expect(authFailureOf(400, 'INVALID_OTP')).toBe('wrong-code')
    expect(authFailureOf(400, 'OTP_EXPIRED')).toBe('wrong-code')
    expect(authFailureOf(403, 'TOO_MANY_ATTEMPTS')).toBe('slow-down')
  })

  it('does not blame the user for what it does not understand', () => {
    expect(authFailureOf(500, undefined)).toBe('unavailable')
    expect(authFailureOf(0, null)).toBe('unavailable')
    expect(authFailureOf(503, 'AUTH_UNAVAILABLE')).toBe('unavailable')
    expect(authFailureOf(400, 'VALIDATION_ERROR')).toBe('unavailable')
  })
})
