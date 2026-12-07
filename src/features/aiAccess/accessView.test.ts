import { describe, expect, it } from 'vitest'
import { accessViewOf, isNoteTooLong } from './accessView'

const at = '2026-12-06T10:00:00.000Z'

describe('accessViewOf', () => {
  it('is none before a request, then waiting', () => {
    expect(accessViewOf(null)).toEqual({ kind: 'none' })
    expect(
      accessViewOf({
        state: 'requested',
        granted: 0,
        used: 0,
        requestedAt: at,
      }),
    ).toEqual({ kind: 'waiting' })
  })

  it('counts the attempts left of an approved account', () => {
    expect(
      accessViewOf({ state: 'approved', granted: 5, used: 2, requestedAt: at }),
    ).toEqual({ kind: 'approved', left: 3, granted: 5 })
    expect(
      accessViewOf({ state: 'approved', granted: 5, used: 5, requestedAt: at }),
    ).toEqual({ kind: 'approved', left: 0, granted: 5 })
  })

  it('says not approved and access ended', () => {
    expect(
      accessViewOf({ state: 'rejected', granted: 0, used: 0, requestedAt: at }),
    ).toEqual({ kind: 'rejected' })
    expect(
      accessViewOf({ state: 'revoked', granted: 2, used: 2, requestedAt: at }),
    ).toEqual({ kind: 'revoked' })
  })
})

describe('isNoteTooLong', () => {
  it('counts the note as the server will, trimmed', () => {
    expect(isNoteTooLong('a'.repeat(500))).toBe(false)
    expect(isNoteTooLong(`  ${'a'.repeat(500)}  `)).toBe(false)
    expect(isNoteTooLong('a'.repeat(501))).toBe(true)
  })
})
