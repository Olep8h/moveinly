import { describe, expect, it } from 'vitest'
import { GENERATION_STATUSES } from '#/server/planDrafts/limits'
import {
  CHARGED,
  accountOptionsOf,
  attemptAccountOf,
  durationSecondsOf,
  reasonOf,
  warningGroupsOf,
} from './aiAttemptsView'
import { attemptResultUrl, attemptsUrl } from './aiAttemptsRemote'

describe('CHARGED', () => {
  it('charges done and failed, gives back refunded and lost, waits on running', () => {
    expect(GENERATION_STATUSES.map((status) => CHARGED[status])).toEqual([
      'pending',
      'yes',
      'yes',
      'no',
      'no',
    ])
  })
})

describe('durationSecondsOf', () => {
  const at = (finishedAt: string | null, status = 'done' as const) => ({
    status,
    startedAt: '2026-12-07T10:00:00.000Z',
    finishedAt,
  })

  it('gives whole seconds from start to end', () => {
    expect(durationSecondsOf(at('2026-12-07T10:00:38.600Z'))).toBe(39)
    expect(
      durationSecondsOf({ ...at('2026-12-07T10:00:02Z'), status: 'refunded' }),
    ).toBe(2)
  })

  it('gives nothing while running, for a lost one, or without an end', () => {
    expect(durationSecondsOf({ ...at(null), status: 'running' })).toBeNull()
    expect(
      durationSecondsOf({ ...at('2026-12-07T10:12:00Z'), status: 'lost' }),
    ).toBeNull()
    expect(durationSecondsOf(at(null))).toBeNull()
  })
})

describe('warningGroupsOf', () => {
  it('counts each code once, in the order first seen', () => {
    expect(
      warningGroupsOf(['no-scale', 'area-mismatch', 'sketch', 'area-mismatch']),
    ).toEqual([
      { code: 'no-scale', count: 1 },
      { code: 'area-mismatch', count: 2 },
      { code: 'sketch', count: 1 },
    ])
    expect(warningGroupsOf([])).toEqual([])
  })
})

describe('accountOptionsOf', () => {
  const accounts = [
    { ownerId: 'user-2', email: 'tom@example.com' },
    { ownerId: 'user-1', email: 'eva@example.com' },
  ]

  it('lists the accounts by address', () => {
    expect(accountOptionsOf(accounts, null)).toEqual([
      { ownerId: 'user-1', label: 'eva@example.com' },
      { ownerId: 'user-2', label: 'tom@example.com' },
    ])
    expect(accountOptionsOf(accounts, 'user-2')).toHaveLength(2)
  })

  it('keeps the account in the address when the list does not know it', () => {
    expect(accountOptionsOf(accounts, 'user-9').at(-1)).toEqual({
      ownerId: 'user-9',
      label: 'user-9',
    })
  })
})

describe('attemptAccountOf', () => {
  it('names the address, else the id, else a closed account', () => {
    expect(attemptAccountOf({ ownerId: 'u', email: 'a@b.c' })).toEqual({
      kind: 'email',
      email: 'a@b.c',
    })
    expect(attemptAccountOf({ ownerId: 'u', email: null })).toEqual({
      kind: 'id',
      ownerId: 'u',
    })
    expect(attemptAccountOf({ ownerId: null, email: null })).toEqual({
      kind: 'closed',
    })
  })
})

describe('reasonOf', () => {
  it('gives the code of an attempt that did not end in a draft', () => {
    expect(reasonOf({ status: 'failed', error: 'max-tokens' })).toBe(
      'max-tokens',
    )
    expect(reasonOf({ status: 'refunded', error: 'overloaded' })).toBe(
      'overloaded',
    )
    expect(reasonOf({ status: 'lost', error: 'lost' })).toBe('lost')
  })
  it('gives none for a done or running one, or a row without a code', () => {
    expect(reasonOf({ status: 'done', error: 'schema' })).toBeNull()
    expect(reasonOf({ status: 'running', error: null })).toBeNull()
    expect(reasonOf({ status: 'failed', error: null })).toBeNull()
    expect(reasonOf({ status: 'failed', error: '' })).toBeNull()
  })
})

describe('the addresses', () => {
  it('asks for one account or all, and a kept answer by id', () => {
    expect(attemptsUrl(null)).toBe('/api/admin/ai-generations')
    expect(attemptsUrl('user 1')).toBe('/api/admin/ai-generations?owner=user+1')
    expect(attemptResultUrl('abc')).toBe('/api/admin/ai-generations/abc/result')
  })
})
