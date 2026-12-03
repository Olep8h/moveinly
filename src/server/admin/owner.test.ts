import { describe, expect, it } from 'vitest'
import { hasOwners, isOwner } from './owner'

describe('isOwner', () => {
  it('is true for an id in the list', () => {
    expect(isOwner('user-1', 'user-1')).toBe(true)
    expect(isOwner('user-2', 'user-1,user-2')).toBe(true)
  })

  it('trims the entries and ignores empty ones', () => {
    expect(isOwner('user-2', ' user-1 , user-2 ,')).toBe(true)
    expect(isOwner('user-1', ',,user-1')).toBe(true)
  })

  it('is false for someone else, nobody, or no list', () => {
    expect(isOwner('user-3', 'user-1,user-2')).toBe(false)
    expect(isOwner(null, 'user-1')).toBe(false)
    expect(isOwner('user-1', undefined)).toBe(false)
    expect(isOwner('user-1', '')).toBe(false)
  })

  it('never takes an empty id for an owner, even beside empty entries', () => {
    expect(isOwner('', 'user-1,,')).toBe(false)
    expect(isOwner('', ' , ')).toBe(false)
    expect(isOwner(' ', ' , ')).toBe(false)
  })

  it('compares whole ids, case and all', () => {
    expect(isOwner('user', 'user-1')).toBe(false)
    expect(isOwner('USER-1', 'user-1')).toBe(false)
    expect(isOwner('user-1 ', 'user-1')).toBe(false)
  })
})

describe('hasOwners', () => {
  it('is true only when the secret names someone', () => {
    expect(hasOwners('user-1')).toBe(true)
    expect(hasOwners(' , user-1')).toBe(true)
    expect(hasOwners(' , ')).toBe(false)
    expect(hasOwners('')).toBe(false)
    expect(hasOwners(undefined)).toBe(false)
  })
})
