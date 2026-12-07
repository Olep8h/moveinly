import { describe, expect, it } from 'vitest'
import { isFeatureOn, planCardOf, waitingDraftOf } from './entryView'

const access = (
  state: 'requested' | 'approved' | 'rejected' | 'revoked',
  granted = 0,
  used = 0,
) => ({ state, granted, used, requestedAt: '2026-12-06T10:00:00Z' })

describe('the plan card', () => {
  it('waits for the access, or says it could not come', () => {
    expect(planCardOf(undefined, null)).toEqual({ kind: 'loading' })
    expect(planCardOf(undefined, 503)).toEqual({ kind: 'error' })
  })
  it('asks a person without a confirmed address to confirm it first', () => {
    expect(planCardOf(undefined, 401)).toEqual({ kind: 'unconfirmed' })
  })
  it('follows the access', () => {
    expect(planCardOf(null, null)).toEqual({ kind: 'none' })
    expect(planCardOf(access('requested'), null)).toEqual({ kind: 'waiting' })
    expect(planCardOf(access('rejected'), null)).toEqual({ kind: 'rejected' })
    expect(planCardOf(access('revoked', 5, 2), null)).toEqual({
      kind: 'revoked',
    })
    expect(planCardOf(access('approved', 5, 1), null)).toEqual({
      kind: 'ready',
      left: 4,
      granted: 5,
    })
    expect(planCardOf(access('approved', 5, 5), null)).toEqual({
      kind: 'no-attempts',
      granted: 5,
    })
  })
})

describe('the entry', () => {
  it('is there only when the server says so', () => {
    expect(isFeatureOn(undefined)).toBe(false)
    expect(isFeatureOn({ enabled: false, drafts: [] })).toBe(false)
    expect(isFeatureOn({ enabled: true, drafts: [] })).toBe(true)
  })
  it('offers the newest reading whose picture is here', () => {
    const list = {
      enabled: true,
      drafts: [
        { id: 'a', state: 'done', startedAt: '2026-12-07T10:00:00Z' },
        { id: 'b', state: 'running', startedAt: '2026-12-07T11:00:00Z' },
        { id: 'c', state: 'done', startedAt: '2026-12-07T12:00:00Z' },
        { id: 'd', state: 'failed', startedAt: '2026-12-07T13:00:00Z' },
      ],
    }
    expect(waitingDraftOf(list, new Set(['a', 'b', 'd']))).toEqual({
      id: 'b',
      state: 'running',
    })
    expect(waitingDraftOf(list, new Set(['a']))).toEqual({
      id: 'a',
      state: 'done',
    })
    expect(waitingDraftOf(list, new Set())).toBeNull()
    expect(
      waitingDraftOf({ ...list, enabled: false }, new Set(['a'])),
    ).toBeNull()
  })
})
