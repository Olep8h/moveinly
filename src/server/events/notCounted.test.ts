import { describe, expect, it } from 'vitest'
import { notCountedIds } from './notCounted'

describe('notCountedIds', () => {
  it("joins the owner's accounts and the test accounts", () => {
    expect(notCountedIds('owner-1', 'tester-1, tester-2')).toEqual([
      'owner-1',
      'tester-1',
      'tester-2',
    ])
  })

  it('trims the entries, leaves out empty ones and names an account once', () => {
    expect(notCountedIds(' owner-1 ,', ',owner-1, tester-1 ,,')).toEqual([
      'owner-1',
      'tester-1',
    ])
  })

  it('works with either secret missing', () => {
    expect(notCountedIds(undefined, 'tester-1')).toEqual(['tester-1'])
    expect(notCountedIds('owner-1', undefined)).toEqual(['owner-1'])
    expect(notCountedIds(undefined, '')).toEqual([])
  })
})
