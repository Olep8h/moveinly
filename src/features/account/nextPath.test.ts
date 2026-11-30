import { describe, expect, it } from 'vitest'
import { accountPath, safeNextPath } from './nextPath'

describe('safeNextPath', () => {
  it('accepts a path of this app', () => {
    expect(safeNextPath('/style')).toBe('/style')
    expect(safeNextPath('/style?x=1')).toBe('/style?x=1')
    expect(safeNextPath('/projects/abc#top')).toBe('/projects/abc#top')
  })

  it('refuses anything that could leave the app', () => {
    for (const value of [
      '//evil.com',
      '/\\evil.com',
      '/%5Cevil.com'.replace('%5C', '\\'),
      'https://evil.com',
      'javascript:alert(1)',
      'style',
      '/ style',
      '/style\nx',
      '',
      undefined,
      null,
      42,
      `/${'a'.repeat(300)}`,
    ])
      expect(safeNextPath(value)).toBeNull()
  })
})

describe('accountPath', () => {
  it('is the account page with where to go on to', () => {
    expect(accountPath(null, false)).toBe('/account')
    expect(accountPath('/style?next=/projects', false)).toBe(
      '/account?next=%2Fstyle%3Fnext%3D%2Fprojects',
    )
  })

  // Google sends the browser back to this address: the claim of a kept quiz result must survive.
  it('keeps the claim of a kept quiz result', () => {
    expect(accountPath('/style', true)).toBe(
      '/account?next=%2Fstyle&keep=taste',
    )
    expect(accountPath(null, true)).toBe('/account?keep=taste')
  })
})
