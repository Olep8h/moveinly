import { describe, expect, it } from 'vitest'
import { workerCache } from './workerCache'

describe('workerCache', () => {
  it('is the zone cache of the Worker', () => {
    const zone = { match: async () => undefined, put: async () => undefined }
    expect(workerCache({ caches: { default: zone } })).toBe(zone)
  })

  it('is null where there is none', () => {
    expect(workerCache({})).toBeNull()
    expect(workerCache({ caches: {} })).toBeNull()
    expect(workerCache({ caches: { default: {} } })).toBeNull()
    expect(workerCache()).toBeNull()
  })
})
