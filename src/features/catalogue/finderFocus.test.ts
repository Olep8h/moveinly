import { describe, expect, it } from 'vitest'
import { finderTriggerSelector } from './finderFocus'

describe('finderTriggerSelector (review of 2026-11-30)', () => {
  it("finds that item's button only, never another item's", () => {
    expect(finderTriggerSelector('item-1')).toBe(
      '[data-catalogue-finder-trigger="item-1"]:not(:disabled)',
    )
  })

  it('quotes an id that holds a quote or a backslash', () => {
    expect(finderTriggerSelector('a"b\\c')).toBe(
      '[data-catalogue-finder-trigger="a\\"b\\\\c"]:not(:disabled)',
    )
  })
})
