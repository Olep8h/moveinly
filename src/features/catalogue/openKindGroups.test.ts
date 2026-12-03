import { describe, expect, it } from 'vitest'
import {
  OPEN_GROUPS_KEY,
  groupToggled,
  initialKindGroups,
  kindShown,
  readOpenGroups,
} from './openKindGroups'

describe('the room groups open on /catalog', () => {
  it("opens only the current kind's group on a first visit, and remembers none", () => {
    expect(initialKindGroups('sofa', null)).toEqual({
      open: ['living'],
      remembered: [],
    })
    expect(initialKindGroups('table_lamp', null).open).toEqual(['lighting'])
    expect(initialKindGroups('desk', []).open).toEqual(['work'])
  })

  it("keeps the groups remembered for the visit, and always the current kind's, in room order", () => {
    expect(initialKindGroups('bed', ['lighting', 'living'])).toEqual({
      open: ['living', 'bedroom', 'lighting'],
      remembered: ['living', 'lighting'],
    })
    expect(initialKindGroups('bed', ['bedroom']).open).toEqual(['bedroom'])
  })

  it('opens and closes one group as the person says, open and remembered, in room order', () => {
    const start = initialKindGroups('sofa', null)
    const opened = groupToggled(start, 'lighting')
    expect(opened).toEqual({
      open: ['living', 'lighting'],
      remembered: ['lighting'],
    })
    expect(groupToggled(opened, 'lighting')).toEqual({
      open: ['living'],
      remembered: [],
    })
    // The current kind's group, opened by itself, is closed and still not remembered.
    expect(groupToggled(opened, 'living')).toEqual({
      open: ['lighting'],
      remembered: ['lighting'],
    })
  })

  it('opens the group of a kind shown later (a link, Back, the product sheet) without remembering it', () => {
    const start = groupToggled(initialKindGroups('table_lamp', null), 'work')
    const later = kindShown(start, 'table')
    expect(later).toEqual({
      open: ['dining', 'work', 'lighting'],
      remembered: ['work'],
    })
    expect(later.remembered).toBe(start.remembered)
    expect(kindShown(later, 'chair')).toBe(later)
    // Opened by the person afterwards, it is remembered from then on.
    expect(groupToggled(groupToggled(later, 'dining'), 'dining')).toEqual({
      open: ['dining', 'work', 'lighting'],
      remembered: ['dining', 'work'],
    })
  })

  it('reads back only a list of known groups', () => {
    expect(OPEN_GROUPS_KEY).toBe('moveinly:catalog-open-groups')
    expect(readOpenGroups('["work","living","work"]')).toEqual([
      'living',
      'work',
    ])
    expect(readOpenGroups('[]')).toEqual([])
    expect(readOpenGroups(null)).toBeNull()
    expect(readOpenGroups('')).toBeNull()
    expect(readOpenGroups('{not json')).toBeNull()
    expect(readOpenGroups('"living"')).toBeNull()
    expect(readOpenGroups('["living","garage"]')).toBeNull()
    expect(readOpenGroups('[1]')).toBeNull()
    // Rooms of the list before 2026-12-03, still in a tab's storage: nothing remembered.
    expect(readOpenGroups('["study","hall-bath"]')).toBeNull()
    expect(readOpenGroups(JSON.stringify(Array(50).fill('living')))).toBeNull()
  })
})
