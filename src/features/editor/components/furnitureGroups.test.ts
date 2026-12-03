import { describe, expect, it } from 'vitest'
import {
  FURNITURE_GROUPS_KEY,
  furnitureGroupToggled,
  initialFurnitureGroups,
  openFurnitureGroups,
  readFurnitureGroups,
  searchChanged,
} from './furnitureGroups'

describe("the furniture list's open rooms", () => {
  it('opens the living room alone on a first visit, and the remembered rooms after', () => {
    expect(initialFurnitureGroups(null)).toEqual({
      open: ['living'],
      closedInSearch: [],
    })
    expect(initialFurnitureGroups(['lighting', 'bedroom']).open).toEqual([
      'bedroom',
      'lighting',
    ])
    expect(initialFurnitureGroups([]).open).toEqual([])
  })

  it('opens and closes a room by its heading', () => {
    const start = initialFurnitureGroups(null)
    const opened = furnitureGroupToggled(start, 'kitchen', null)
    expect(opened.open).toEqual(['living', 'kitchen'])
    expect(furnitureGroupToggled(opened, 'living', null).open).toEqual([
      'kitchen',
    ])
  })

  it('opens every room with a match while searching, and gives the rooms back after', () => {
    const start = initialFurnitureGroups(null)
    const matched = ['bedroom', 'hall'] as const
    expect(openFurnitureGroups(start, matched)).toEqual(['bedroom', 'hall'])
    // A room closed during the search stays closed until the search changes.
    const closed = furnitureGroupToggled(start, 'hall', matched)
    expect(openFurnitureGroups(closed, matched)).toEqual(['bedroom'])
    expect(closed.open).toEqual(['living'])
    expect(openFurnitureGroups(searchChanged(closed), matched)).toEqual([
      'bedroom',
      'hall',
    ])
    // Cleared: the rooms as the person left them.
    expect(openFurnitureGroups(searchChanged(closed), null)).toEqual(['living'])
  })

  it('reads back only a list of known rooms', () => {
    expect(FURNITURE_GROUPS_KEY).toBe('moveinly:editor:furniture-open-groups')
    expect(readFurnitureGroups('["other","living"]')).toEqual([
      'living',
      'other',
    ])
    expect(readFurnitureGroups('[]')).toEqual([])
    expect(readFurnitureGroups(null)).toBeNull()
    expect(readFurnitureGroups('{')).toBeNull()
    expect(readFurnitureGroups('["garage"]')).toBeNull()
  })
})
