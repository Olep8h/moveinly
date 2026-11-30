import { describe, expect, it } from 'vitest'
import { shouldAnimateRows } from './rowAnimation'

describe('rows animate in', () => {
  it('for the first page of a new result set', () => {
    expect(
      shouldAnimateRows({ resultKey: 'b', playedKey: 'a', pageIndex: 0 }),
    ).toBe(true)
    expect(
      shouldAnimateRows({ resultKey: 'a', playedKey: null, pageIndex: 0 }),
    ).toBe(true)
  })

  it('not for a following page of the same set', () => {
    expect(
      shouldAnimateRows({ resultKey: 'b', playedKey: 'a', pageIndex: 1 }),
    ).toBe(false)
    expect(
      shouldAnimateRows({ resultKey: 'a', playedKey: 'a', pageIndex: 2 }),
    ).toBe(false)
  })

  it('not when the virtual list mounts a row of a set already played', () => {
    expect(
      shouldAnimateRows({ resultKey: 'a', playedKey: 'a', pageIndex: 0 }),
    ).toBe(false)
  })
})
