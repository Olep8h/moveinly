import { describe, expect, it } from 'vitest'
import { FALLBACK_MAIL_FROM, originOf, siteSettingsOf } from './site'

describe('originOf', () => {
  it('takes an https origin as written', () => {
    expect(originOf('https://moveinly.app')).toBe('https://moveinly.app')
    expect(originOf(' https://moveinly.app ')).toBe('https://moveinly.app')
  })

  it('refuses http, a path, a trailing slash and anything that is not text', () => {
    for (const value of [
      'http://moveinly.app',
      'https://moveinly.app/',
      'https://moveinly.app/x',
      'moveinly.app',
      '',
      undefined,
      42,
    ])
      expect(originOf(value)).toBeNull()
  })
})

describe('siteSettingsOf', () => {
  it('reads the variables', () => {
    const settings = siteSettingsOf({
      APP_ORIGIN: 'https://moveinly.app',
      LEGACY_HOSTS: 'www.moveinly.app, Moveinly.Moveinly.Workers.Dev ,',
      LEGACY_API_UNTIL: '2026-12-24T00:00:00Z',
      MAIL_FROM: 'moveinly <noreply@moveinly.app>',
      SEARCH_INDEXING: 'on',
    })
    expect(settings).toEqual({
      appOrigin: 'https://moveinly.app',
      legacyHosts: new Set([
        'www.moveinly.app',
        'moveinly.moveinly.workers.dev',
      ]),
      legacyApiUntil: Date.parse('2026-12-24T00:00:00Z'),
      mailFrom: 'moveinly <noreply@moveinly.app>',
      indexing: true,
    })
  })

  it('takes the safe side when a variable is missing or malformed', () => {
    const settings = siteSettingsOf({
      APP_ORIGIN: 'moveinly.app',
      LEGACY_API_UNTIL: 'soon',
      SEARCH_INDEXING: 'yes',
    })
    expect(settings.appOrigin).toBe('https://moveinly.app')
    expect(settings.legacyHosts.size).toBe(0)
    expect(settings.legacyApiUntil).toBeNull()
    expect(settings.mailFrom).toBe(FALLBACK_MAIL_FROM)
    expect(settings.indexing).toBe(false)
  })
})
