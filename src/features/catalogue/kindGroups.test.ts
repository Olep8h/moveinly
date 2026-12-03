import { describe, expect, it } from 'vitest'
import { CATALOGUE_KINDS } from '#/domain'
import { KIND_GROUPS, groupName, groupOfKind, kindLabel } from './kindGroups'

describe('the kinds by room', () => {
  it('holds every catalogue kind exactly once, and no other', () => {
    const listed = KIND_GROUPS.flatMap((group) => group.kinds)
    expect(new Set(listed).size).toBe(listed.length)
    expect([...listed].sort()).toEqual([...CATALOGUE_KINDS].sort())
  })

  it("keeps the editor's rooms and order, leaving out the rooms no shop sells for", () => {
    expect(KIND_GROUPS.map((group) => group.id)).toEqual([
      'living',
      'bedroom',
      'kitchen',
      'dining',
      'work',
      'hall',
      'bathroom',
      'lighting',
    ])
    expect(KIND_GROUPS[0].kinds.slice(0, 2)).toEqual(['sofa', 'sofa_bed'])
    expect(groupOfKind('sideboard')).toBe('dining')
    expect(groupOfKind('bar_stool')).toBe('kitchen')
  })

  it('names the rooms as the furniture list does, and the kinds', () => {
    expect(groupName('hall')).toBe('Hallway')
    expect(groupName('work')).toBe('Work')
    expect(groupName('lighting')).toBe('Lighting')
    expect(kindLabel('bed')).toBe('Double bed')
    for (const kind of CATALOGUE_KINDS) expect(kindLabel(kind)).not.toBe('')
  })

  it('finds the room of every kind', () => {
    expect(groupOfKind('sofa')).toBe('living')
    expect(groupOfKind('nightstand')).toBe('bedroom')
    expect(groupOfKind('pendant_lamp')).toBe('lighting')
    for (const group of KIND_GROUPS)
      for (const kind of group.kinds) expect(groupOfKind(kind)).toBe(group.id)
  })
})
