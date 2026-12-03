import { describe, expect, it } from 'vitest'
import { beaconScript, PRODUCTION_BEACON_TOKEN } from './analytics'

describe('beaconScript', () => {
  it('gives no script when analytics are off for this build', () => {
    expect(beaconScript(false)).toBeNull()
  })

  it("gives Cloudflare's module script with the site's token when they are on", () => {
    expect(beaconScript(true)).toEqual({
      type: 'module',
      src: 'https://static.cloudflareinsights.com/beacon.min.js',
      'data-cf-beacon': `{"token":"${PRODUCTION_BEACON_TOKEN}"}`,
    })
  })

  it('holds a token of the shape Cloudflare gives', () => {
    expect(PRODUCTION_BEACON_TOKEN).toMatch(/^[0-9a-f]{32}$/)
  })
})
