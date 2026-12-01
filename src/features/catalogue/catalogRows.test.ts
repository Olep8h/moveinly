import { describe, expect, it } from 'vitest'
import { needsMore } from './catalogRows'

describe('the catalogue rows', () => {
  it('asks for the next page when the sixth row from the end is on screen', () => {
    expect(needsMore({ lastRow: 17, count: 24, hasMore: true })).toBe(false)
    expect(needsMore({ lastRow: 18, count: 24, hasMore: true })).toBe(true)
    expect(needsMore({ lastRow: 23, count: 24, hasMore: false })).toBe(false)
    expect(needsMore({ lastRow: -1, count: 0, hasMore: true })).toBe(false)
  })
})
