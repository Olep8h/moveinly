import { describe, expect, it } from 'vitest'
import {
  OPEN_GROUPS_KEY,
  initialOpenGroups,
  readOpenGroups,
  toggledGroup,
  withGroupOpen,
} from './openKindGroups'

describe('the room groups open on /catalog', () => {
  it("opens only the current kind's group on a first visit", () => {
    expect(initialOpenGroups('sofa', null)).toEqual(['living'])
    expect(initialOpenGroups('table_lamp', null)).toEqual(['lighting'])
    expect(initialOpenGroups('desk', [])).toEqual(['study'])
  })

  it("keeps the groups remembered for the visit, and always the current kind's, in room order", () => {
    expect(initialOpenGroups('bed', ['lighting', 'living'])).toEqual([
      'living',
      'bedroom',
      'lighting',
    ])
    expect(initialOpenGroups('bed', ['bedroom'])).toEqual(['bedroom'])
  })

  it('opens and closes one group, keeping the room order and no duplicates', () => {
    expect(toggledGroup(['living'], 'lighting')).toEqual(['living', 'lighting'])
    expect(toggledGroup(['living', 'lighting'], 'living')).toEqual(['lighting'])
    expect(withGroupOpen(['lighting'], 'dining')).toEqual([
      'dining',
      'lighting',
    ])
    const open = ['living'] as const
    expect(withGroupOpen(open, 'living')).toBe(open)
  })

  it('reads back only a list of known groups', () => {
    expect(OPEN_GROUPS_KEY).toBe('moveinly:catalog-open-groups')
    expect(readOpenGroups('["study","living","study"]')).toEqual([
      'living',
      'study',
    ])
    expect(readOpenGroups('[]')).toEqual([])
    expect(readOpenGroups(null)).toBeNull()
    expect(readOpenGroups('')).toBeNull()
    expect(readOpenGroups('{not json')).toBeNull()
    expect(readOpenGroups('"living"')).toBeNull()
    expect(readOpenGroups('["living","garage"]')).toBeNull()
    expect(readOpenGroups('[1]')).toBeNull()
    expect(readOpenGroups(JSON.stringify(Array(50).fill('living')))).toBeNull()
  })
})
