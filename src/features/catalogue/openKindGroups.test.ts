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
    expect(initialKindGroups('desk', []).open).toEqual(['study'])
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
    const start = groupToggled(initialKindGroups('table_lamp', null), 'study')
    const later = kindShown(start, 'table')
    expect(later).toEqual({
      open: ['dining', 'study', 'lighting'],
      remembered: ['study'],
    })
    expect(later.remembered).toBe(start.remembered)
    expect(kindShown(later, 'chair')).toBe(later)
    // Opened by the person afterwards, it is remembered from then on.
    expect(groupToggled(groupToggled(later, 'dining'), 'dining')).toEqual({
      open: ['dining', 'study', 'lighting'],
      remembered: ['dining', 'study'],
    })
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
