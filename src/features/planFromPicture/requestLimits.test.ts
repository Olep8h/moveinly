import { describe, expect, it } from 'vitest'
import { MAX_TILE_CHARS, MAX_TILES_CHARS, fitsRequest } from './requestLimits'

describe('the request fits the server', () => {
  it('each tile and all together', () => {
    expect(fitsRequest([1000, 2000, 2000, 2000, 2000])).toBe(true)
    expect(fitsRequest([MAX_TILE_CHARS + 1, 4, 4, 4, 4])).toBe(false)
    const fifth = Math.floor(MAX_TILES_CHARS / 5)
    expect(fitsRequest([fifth, fifth, fifth, fifth, fifth])).toBe(true)
    expect(fitsRequest([fifth, fifth, fifth, fifth, fifth + 10])).toBe(false)
  })
})
