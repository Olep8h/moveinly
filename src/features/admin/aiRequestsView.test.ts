import { describe, expect, it } from 'vitest'
import { actionsFor, countOf, usdOf } from './aiRequestsView'

describe('usdOf', () => {
  it('writes millionths of a dollar as dollars with cents', () => {
    expect(usdOf(0, 'en')).toBe('0.00')
    expect(usdOf(12_345_678, 'en')).toBe('12.35')
    expect(usdOf(12_345_678, 'cs')).toBe('12,35')
  })
})

describe('actionsFor', () => {
  it('offers approve and reject to a waiting request', () => {
    expect(actionsFor('requested')).toEqual({
      approve: true,
      reject: true,
      add: false,
      revoke: false,
    })
  })

  it('offers add and revoke to an approved account', () => {
    expect(actionsFor('approved')).toEqual({
      approve: false,
      reject: false,
      add: true,
      revoke: true,
    })
  })

  it('offers approve again to a rejected or revoked account', () => {
    for (const state of ['rejected', 'revoked'] as const)
      expect(actionsFor(state)).toEqual({
        approve: true,
        reject: false,
        add: false,
        revoke: false,
      })
  })
})

describe('countOf', () => {
  it('takes a whole number from 1 to 50', () => {
    expect(countOf('5')).toBe(5)
    expect(countOf(' 50 ')).toBe(50)
    for (const text of ['', '0', '51', '2.5', '-1', 'five', '1e1'])
      expect(countOf(text)).toBeNull()
  })
})
