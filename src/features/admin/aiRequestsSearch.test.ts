import { describe, expect, it } from 'vitest'
import {
  aiFilterOf,
  aiRequestsSearchOf,
  aiSearchOf,
  attemptsOwnerOf,
} from './aiRequestsSearch'

describe('the access requests filter in the address', () => {
  it('reads a known state, else the default', () => {
    expect(aiRequestsSearchOf({ state: 'approved' })).toEqual({
      state: 'approved',
      owner: undefined,
    })
    expect(aiRequestsSearchOf({ state: 'gone' }).state).toBeUndefined()
    expect(aiRequestsSearchOf({})).toEqual({
      state: undefined,
      owner: undefined,
    })
    expect(aiFilterOf({ state: undefined, owner: undefined })).toBe('waiting')
    expect(aiFilterOf({ state: 'all', owner: undefined })).toBe('all')
  })

  it('reads the attempts’ account, else every account', () => {
    expect(aiRequestsSearchOf({ owner: 'user-21' }).owner).toBe('user-21')
    for (const owner of ['', 42, 'x'.repeat(201), null])
      expect(aiRequestsSearchOf({ owner }).owner).toBeUndefined()
    expect(attemptsOwnerOf({ state: undefined, owner: 'user-21' })).toBe(
      'user-21',
    )
    expect(attemptsOwnerOf({ state: undefined, owner: undefined })).toBeNull()
  })

  it('leaves the defaults out of the address', () => {
    expect(aiSearchOf('waiting')).toEqual({
      state: undefined,
      owner: undefined,
    })
    expect(aiSearchOf('all', 'user-21')).toEqual({
      state: 'all',
      owner: 'user-21',
    })
  })
})
