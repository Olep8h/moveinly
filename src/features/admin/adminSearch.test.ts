import { describe, expect, it } from 'vitest'
import { adminSearchOf } from './adminSearch'

describe('adminSearchOf', () => {
  it('reads the filters from the address', () => {
    expect(
      adminSearchOf({ topic: 'country', country: 'pl', state: 'all' }),
    ).toEqual({ topic: 'country', country: 'PL', state: 'all' })
  })

  it('shows new messages of every topic and country by default', () => {
    expect(adminSearchOf({})).toEqual({
      topic: undefined,
      country: undefined,
      state: 'new',
    })
  })

  it('falls back to the default for a value edited by hand, never an error', () => {
    expect(
      adminSearchOf({ topic: 'nope', country: 'Poland', state: 7, extra: 'x' }),
    ).toEqual({ topic: undefined, country: undefined, state: 'new' })
  })
})
