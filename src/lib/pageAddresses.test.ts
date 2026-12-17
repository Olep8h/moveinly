import { describe, expect, it } from 'vitest'
import type { PrerenderedPage } from './prerendered'
import { PRERENDERED_PATHS, addressesOf, alternatesOf } from './prerendered'
import { hrefIn, isMissingIn, toPublicUrl, toRouteUrl } from './pageAddresses'

const HOME: PrerenderedPage = { route: '/', en: '/', cs: '/cs' }
const CZECH_ONLY: PrerenderedPage = {
  route: '/will-it-fit',
  cs: '/cs/vejde-se-nabytek',
}
const BOTH: PrerenderedPage = {
  route: '/about',
  en: '/about-moveinly',
  cs: '/cs/o-nas',
}
const PAGES = [HOME, CZECH_ONLY, BOTH]
const at = (path: string) => new URL(path, 'https://moveinly.app')
const routeOf = (path: string) => toRouteUrl(at(path), PAGES).href
const publicOf = (path: string, locale: 'en' | 'cs') =>
  toPublicUrl(at(path), locale, PAGES).href

describe('toRouteUrl', () => {
  it("finds the route of a page by each language's own address, and keeps the query", () => {
    expect(routeOf('/cs/vejde-se-nabytek?a=1#top')).toBe(
      'https://moveinly.app/will-it-fit?a=1#top',
    )
    expect(routeOf('/cs/o-nas')).toBe('https://moveinly.app/about')
    expect(routeOf('/about-moveinly')).toBe('https://moveinly.app/about')
  })

  it('takes the prefix off every other address, as before', () => {
    expect(routeOf('/cs/projects/abc?view=3d')).toBe(
      'https://moveinly.app/projects/abc?view=3d',
    )
    expect(routeOf('/cs')).toBe('https://moveinly.app/')
    expect(routeOf('/editor')).toBe('https://moveinly.app/editor')
  })
})

describe('toPublicUrl', () => {
  it("gives a page its language's own address", () => {
    expect(publicOf('/will-it-fit?a=1#top', 'cs')).toBe(
      'https://moveinly.app/cs/vejde-se-nabytek?a=1#top',
    )
    expect(publicOf('/about', 'en')).toBe('https://moveinly.app/about-moveinly')
  })

  it('puts the prefix on every other address, as before', () => {
    expect(publicOf('/projects/abc', 'cs')).toBe(
      'https://moveinly.app/cs/projects/abc',
    )
    expect(publicOf('/', 'cs')).toBe('https://moveinly.app/cs')
    expect(publicOf('/editor', 'en')).toBe('https://moveinly.app/editor')
  })
})

describe('hrefIn', () => {
  it('leads to the same page in the other language, at its own address there', () => {
    expect(hrefIn('/about', 'cs', PAGES)).toBe('/cs/o-nas')
    expect(hrefIn('/about', 'en', PAGES)).toBe('/about-moveinly')
    expect(hrefIn('/projects/abc', 'cs', PAGES)).toBe('/cs/projects/abc')
  })

  it('leads to the home page of a language the page does not have', () => {
    expect(hrefIn('/will-it-fit', 'en', PAGES)).toBe('/')
    expect(hrefIn('/will-it-fit', 'cs', PAGES)).toBe('/cs/vejde-se-nabytek')
  })
})

describe('isMissingIn', () => {
  it('is a page that has no version in the language; nothing else is', () => {
    expect(isMissingIn('/will-it-fit', 'en', PAGES)).toBe(true)
    expect(isMissingIn('/will-it-fit', 'cs', PAGES)).toBe(false)
    expect(isMissingIn('/about', 'en', PAGES)).toBe(false)
    expect(isMissingIn('/editor', 'en', PAGES)).toBe(false)
  })
})

describe('alternatesOf', () => {
  it('pairs the languages a page has, each at its own address, English for the rest', () => {
    expect(alternatesOf(BOTH)).toEqual([
      { hrefLang: 'en', path: '/about-moveinly' },
      { hrefLang: 'cs', path: '/cs/o-nas' },
      { hrefLang: 'x-default', path: '/about-moveinly' },
    ])
  })

  it('names the one language of a page that has no other', () => {
    expect(alternatesOf(CZECH_ONLY)).toEqual([
      { hrefLang: 'cs', path: CZECH_ONLY.cs },
    ])
  })
})

describe('addressesOf', () => {
  it('lists the addresses that exist', () => {
    expect(addressesOf(PAGES)).toEqual([
      '/',
      '/cs',
      '/cs/vejde-se-nabytek',
      '/about-moveinly',
      '/cs/o-nas',
    ])
  })
})

describe('PRERENDERED_PATHS', () => {
  it('has one plain address per page and language: lower case, Czech ones under /cs', () => {
    const addresses = addressesOf(PRERENDERED_PATHS)
    expect(new Set(addresses).size).toBe(addresses.length)
    for (const { en, cs } of PRERENDERED_PATHS) {
      expect(en ?? cs).toBeDefined()
      if (en) expect(en).toMatch(/^\/(?!cs(\/|$))([a-z0-9-]+)?$/)
      if (cs) expect(cs).toMatch(/^\/cs(\/[a-z0-9-]+)?$/)
    }
  })
})
