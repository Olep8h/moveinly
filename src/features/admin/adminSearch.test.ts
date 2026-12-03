import { describe, expect, it } from 'vitest'
import { adminSearchOf, filterOf, searchPatchOf } from './adminSearch'

describe('adminSearchOf', () => {
  it('reads the filters from the address', () => {
    expect(
      adminSearchOf({ topic: 'country', country: 'pl', state: 'all' }),
    ).toEqual({ topic: 'country', country: 'PL', state: 'all' })
  })

  it('leaves the defaults out of the address, and shows new messages of every topic and country', () => {
    const search = adminSearchOf({})
    expect(search).toEqual({
      topic: undefined,
      country: undefined,
      state: undefined,
    })
    expect(filterOf(search)).toEqual({
      topic: undefined,
      country: undefined,
      state: 'new',
    })
  })

  it('writes the default state as no state', () => {
    expect(searchPatchOf({ state: 'new' })).toEqual({ state: undefined })
    expect(searchPatchOf({ state: 'done' })).toEqual({ state: 'done' })
    expect(searchPatchOf({ country: 'PL' })).toEqual({ country: 'PL' })
  })

  it('falls back to the default for a value edited by hand, never an error', () => {
    expect(
      adminSearchOf({ topic: 'nope', country: 'Poland', state: 7, extra: 'x' }),
    ).toEqual({ topic: undefined, country: undefined, state: undefined })
  })
})
