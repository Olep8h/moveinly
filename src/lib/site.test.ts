import { describe, expect, it } from 'vitest'
import { unstable_readConfig } from 'wrangler'
import { PRERENDERED_ADDRESSES } from './prerendered'
import { PRODUCTION_ORIGIN, appOrigin, siteUrl } from './site'

const production = unstable_readConfig({ config: 'wrangler.jsonc' })
const preview = unstable_readConfig({
  config: 'wrangler.jsonc',
  env: 'preview',
})

describe('the site address in wrangler.jsonc', () => {
  it("is production's APP_ORIGIN, the address our requests to shops name", () => {
    expect(production.vars.APP_ORIGIN).toBe(PRODUCTION_ORIGIN)
  })

  it('is served at moveinly.app and www.moveinly.app, and www only moves people on', () => {
    expect(production.routes).toEqual([
      { pattern: 'moveinly.app', custom_domain: true },
      { pattern: 'www.moveinly.app', custom_domain: true },
    ])
    const legacy = String(production.vars.LEGACY_HOSTS).split(',')
    expect(legacy).toEqual([
      'www.moveinly.app',
      'moveinly.moveinly.workers.dev',
    ])
    expect(legacy).not.toContain(new URL(PRODUCTION_ORIGIN).host)
  })

  it("keeps the preview on its own workers.dev address, out of search results and production's domains", () => {
    expect(preview.routes).toEqual([])
    expect(preview.workers_dev).toBe(true)
    expect(preview.vars.APP_ORIGIN).toBe(
      'https://moveinly-preview.moveinly.workers.dev',
    )
    expect(preview.vars.SEARCH_INDEXING).toBe('off')
    expect(production.vars.SEARCH_INDEXING).toBe('on')
  })

  it('sends the prerendered pages, and only them, through the Worker', () => {
    expect(production.assets?.binding).toBe('ASSETS')
    expect(production.assets?.run_worker_first).toEqual(PRERENDERED_ADDRESSES)
    expect(preview.assets?.run_worker_first).toEqual(PRERENDERED_ADDRESSES)
  })

  it('gives LEGACY_API_UNTIL as a date, or not at all', () => {
    for (const config of [production, preview]) {
      const until = String(config.vars.LEGACY_API_UNTIL ?? '')
      if (until !== '') expect(Number.isNaN(Date.parse(until))).toBe(false)
    }
  })
})

describe('appOrigin', () => {
  it("is production's outside a Vite build", () => {
    expect(appOrigin()).toBe(PRODUCTION_ORIGIN)
  })
})

describe('siteUrl', () => {
  it('puts a path and its query on the origin', () => {
    expect(siteUrl('/cs/privacy?x=1', 'https://moveinly.app')).toBe(
      'https://moveinly.app/cs/privacy?x=1',
    )
    expect(siteUrl('/', 'https://moveinly.app')).toBe('https://moveinly.app/')
  })
})
