import { describe, expect, it } from 'vitest'
import { accountModeOf } from './accountMode'

describe('accountModeOf', () => {
  it('opens on "Create account" for mode=sign-up', () => {
    expect(accountModeOf('sign-up')).toBe('sign-up')
  })

  it('opens on "Sign in" for anything else', () => {
    expect(accountModeOf('sign-in')).toBe('sign-in')
    expect(accountModeOf(undefined)).toBe('sign-in')
    expect(accountModeOf('')).toBe('sign-in')
    expect(accountModeOf('SIGN-UP')).toBe('sign-in')
    expect(accountModeOf(['sign-up'])).toBe('sign-in')
    expect(accountModeOf(1)).toBe('sign-in')
  })
})
