import { describe, expect, it } from 'vitest'
import {
  isAppScreen,
  legacyRedirect,
  robotsTxt,
  siteFile,
  sitemapXml,
  withIndexing,
} from './siteRequests'
import type { SiteSettings } from './site'

const OLD = 'moveinly.moveinly.workers.dev'
const UNTIL = Date.parse('2026-12-24T00:00:00Z')
const SETTINGS: SiteSettings = {
  appOrigin: 'https://moveinly.app',
  legacyHosts: new Set(['www.moveinly.app', OLD]),
  legacyApiUntil: UNTIL,
  mailFrom: 'moveinly <noreply@moveinly.app>',
  indexing: true,
}
const BEFORE = UNTIL - 1
const AFTER = UNTIL

const redirectOf = (address: string, now = BEFORE, settings = SETTINGS) =>
  legacyRedirect(new URL(address), settings, now)

describe('legacyRedirect', () => {
  it('moves a page of an old host to the same path and query on the site, for good', () => {
    const moved = redirectOf(`https://${OLD}/cs/projects/abc?view=3d`)
    expect(moved?.status).toBe(301)
    expect(moved?.headers.get('location')).toBe(
      'https://moveinly.app/cs/projects/abc?view=3d',
    )
    expect(moved?.headers.get('cache-control')).toBe('public, max-age=86400')
  })

  it('moves www to the bare domain', () => {
    expect(
      redirectOf('https://www.moveinly.app/')?.headers.get('location'),
    ).toBe('https://moveinly.app/')
  })

  it('compares hosts without regard to case', () => {
    expect(redirectOf('https://WWW.Moveinly.app/terms')?.status).toBe(301)
  })

  it("still answers the app's own requests on an old host until LEGACY_API_UNTIL", () => {
    for (const path of [
      '/api/auth/get-session',
      '/_serverFn/abc',
      '/api/events',
    ])
      expect(redirectOf(`https://${OLD}${path}`)).toBeNull()
    expect(redirectOf(`https://${OLD}/api-docs`)?.status).toBe(301)
  })

  it("moves the app's requests too once LEGACY_API_UNTIL has come", () => {
    expect(redirectOf(`https://${OLD}/api/events`, AFTER)?.status).toBe(301)
  })

  it("moves the app's requests at once when no LEGACY_API_UNTIL is set", () => {
    expect(
      redirectOf(`https://${OLD}/api/events`, BEFORE, {
        ...SETTINGS,
        legacyApiUntil: null,
      })?.status,
    ).toBe(301)
  })

  it('leaves the site itself, the preview and a local server alone', () => {
    for (const address of [
      'https://moveinly.app/',
      'https://moveinly-preview.moveinly.workers.dev/',
      'http://localhost:3000/editor',
    ])
      expect(redirectOf(address)).toBeNull()
  })
})

describe('robotsTxt', () => {
  it("lets search engines into production, except the app's requests, and names the sitemap", () => {
    expect(robotsTxt(SETTINGS)).toBe(
      'User-agent: *\nDisallow: /api/\nDisallow: /_serverFn/\n\nSitemap: https://moveinly.app/sitemap.xml\n',
    )
  })

  it('keeps them out of a site that is not indexed', () => {
    expect(robotsTxt({ ...SETTINGS, indexing: false })).toBe(
      'User-agent: *\nDisallow: /\n',
    )
  })
})

describe('sitemapXml', () => {
  it('lists every public page in both languages with its alternates', () => {
    const xml = sitemapXml(SETTINGS)
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
    expect(locs).toEqual([
      'https://moveinly.app/',
      'https://moveinly.app/cs',
      'https://moveinly.app/privacy',
      'https://moveinly.app/cs/privacy',
      'https://moveinly.app/terms',
      'https://moveinly.app/cs/terms',
      // Czech only, at its own address.
      'https://moveinly.app/cs/pudorys-bytu-online',
      'https://moveinly.app/cs/vejde-se-nabytek',
      'https://moveinly.app/cs/navrh-interieru-online',
    ])
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="cs" href="https://moveinly.app/cs/terms"/>',
    )
  })

  it('lists a page in one language once, with that language alone', () => {
    const xml = sitemapXml(SETTINGS, [
      { route: '/will-it-fit', cs: '/cs/vejde-se-nabytek' },
    ])
    expect(xml.match(/<url>.*<\/url>/g)).toEqual([
      '<url><loc>https://moveinly.app/cs/vejde-se-nabytek</loc><xhtml:link rel="alternate" hreflang="cs" href="https://moveinly.app/cs/vejde-se-nabytek"/></url>',
    ])
  })
})

describe('siteFile', () => {
  const get = (path: string, method = 'GET', settings = SETTINGS) =>
    siteFile(new Request(`https://moveinly.app${path}`, { method }), settings)

  it('answers robots.txt and the sitemap', async () => {
    const robots = get('/robots.txt')
    expect(robots?.headers.get('content-type')).toBe(
      'text/plain; charset=utf-8',
    )
    expect(await robots?.text()).toContain('Sitemap:')
    const sitemap = get('/sitemap.xml')
    expect(sitemap?.headers.get('content-type')).toBe(
      'application/xml; charset=utf-8',
    )
  })

  it('has no sitemap on a site that is not indexed', () => {
    expect(
      get('/sitemap.xml', 'GET', { ...SETTINGS, indexing: false }),
    ).toBeNull()
  })

  it('answers HEAD without a body, and nothing else', async () => {
    expect(await get('/robots.txt', 'HEAD')?.text()).toBe('')
    expect(get('/robots.txt', 'POST')).toBeNull()
    expect(get('/')).toBeNull()
  })
})

describe('isAppScreen', () => {
  it("knows the app's screens and what is under them, in both languages", () => {
    for (const path of [
      '/editor',
      '/account',
      '/projects',
      '/projects/abc',
      '/projects/new',
      '/admin/feedback',
      '/style',
      '/catalog',
      '/cs/editor',
      '/cs/projects/abc',
      '/cs/admin/ai-requests',
      '/Catalog',
    ])
      expect(isAppScreen(path)).toBe(true)
  })

  it('leaves the public pages and other addresses alone', () => {
    for (const path of [
      '/',
      '/cs',
      '/privacy',
      '/cs/terms',
      '/robots.txt',
      '/catalogue',
      '/editorial',
      '/api/catalogue',
    ])
      expect(isAppScreen(path)).toBe(false)
  })
})

describe('withIndexing', () => {
  it('marks every answer of a site that is not indexed', () => {
    const marked = withIndexing(new Response('x'), '/', {
      ...SETTINGS,
      indexing: false,
    })
    expect(marked.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  it("marks the app's screens on production too", () => {
    for (const path of ['/editor', '/cs/projects/abc', '/admin/feedback'])
      expect(
        withIndexing(new Response('x'), path, SETTINGS).headers.get(
          'x-robots-tag',
        ),
      ).toBe('noindex, nofollow')
  })

  it("leaves production's public pages as they are", () => {
    const response = new Response('x')
    expect(withIndexing(response, '/cs/privacy', SETTINGS)).toBe(response)
  })
})
