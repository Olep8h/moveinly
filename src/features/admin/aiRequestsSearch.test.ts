import { describe, expect, it } from 'vitest'
import { aiFilterOf, aiRequestsSearchOf, aiSearchOf } from './aiRequestsSearch'

describe('the access requests filter in the address', () => {
  it('reads a known state, else the default', () => {
    expect(aiRequestsSearchOf({ state: 'approved' })).toEqual({
      state: 'approved',
    })
    expect(aiRequestsSearchOf({ state: 'gone' })).toEqual({ state: undefined })
    expect(aiRequestsSearchOf({})).toEqual({ state: undefined })
    expect(aiFilterOf({ state: undefined })).toBe('waiting')
    expect(aiFilterOf({ state: 'all' })).toBe('all')
  })

  it('leaves the default out of the address', () => {
    expect(aiSearchOf('waiting')).toEqual({ state: undefined })
    expect(aiSearchOf('all')).toEqual({ state: 'all' })
  })
})
