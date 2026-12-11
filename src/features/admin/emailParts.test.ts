import { describe, expect, it } from 'vitest'
import { emailParts } from './emailParts'

describe('an e-mail address in a narrow column', () => {
  it('breaks only before the "@"', () => {
    expect(emailParts('jana.novakova-dlouha@seznam.cz')).toEqual([
      'jana.novakova-dlouha',
      '@seznam.cz',
    ])
  })
  it('takes the last "@" (a quoted local part may hold one)', () => {
    expect(emailParts('"a@b"@example.com')).toEqual(['"a@b"', '@example.com'])
  })
  it('keeps anything without a name before an "@" whole', () => {
    expect(emailParts('no-address')).toEqual(['no-address'])
    expect(emailParts('@example.com')).toEqual(['@example.com'])
  })
})
