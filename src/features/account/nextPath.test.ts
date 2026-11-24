import { describe, expect, it } from 'vitest'
import { safeNextPath } from './nextPath'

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
