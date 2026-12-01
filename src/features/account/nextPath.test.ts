import { describe, expect, it } from 'vitest'
import { accountPath, safeNextPath } from './nextPath'

describe('safeNextPath', () => {
  it('accepts a path of this app', () => {
    expect(safeNextPath('/style')).toBe('/style')
    expect(safeNextPath('/style?x=1')).toBe('/style?x=1')
    expect(safeNextPath('/projects/abc#top')).toBe('/projects/abc#top')
  })

  // A filtered catalogue's address is long; the way back to it must survive.
  it('accepts a long path of this app', () => {
    const catalog =
      '/catalog?kind=sofa&sort=price-asc&priceMin=5000&priceMax=40000' +
      '&palette=%5B%22light%22%2C%22warm%22%2C%22neutral%22%5D' +
      '&material=%5B%22wood%22%2C%22fabric%22%2C%22metal%22%2C%22leather%22%5D' +
      '&width=%5B%22120-160%22%2C%22160-200%22%5D&inStock=true&seats=3' +
      '&q=%22corner%20sofa%20with%20a%20chaise%22'.repeat(4)
    expect(catalog.length).toBeGreaterThan(200)
    expect(catalog.length).toBeLessThanOrEqual(1000)
    expect(safeNextPath(catalog)).toBe(catalog)
    expect(safeNextPath(`/${'a'.repeat(999)}`)).toBe(`/${'a'.repeat(999)}`)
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
      `/${'a'.repeat(1000)}`,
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

  // Sent from the catalogue to change the country: after Google the page still offers it.
  it('keeps the country as the reason for coming', () => {
    expect(accountPath('/catalog?kind=bed', false, true)).toBe(
      '/account?next=%2Fcatalog%3Fkind%3Dbed&focus=country',
    )
    expect(accountPath(null, true, true)).toBe(
      '/account?keep=taste&focus=country',
    )
  })
})
