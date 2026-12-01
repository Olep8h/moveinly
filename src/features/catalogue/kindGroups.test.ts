import { describe, expect, it } from 'vitest'
import { CATALOGUE_KINDS } from '#/domain'
import { KIND_GROUPS, groupName, kindLabel } from './kindGroups'

describe('the kinds by room', () => {
  it('holds every catalogue kind exactly once, and no other', () => {
    const listed = KIND_GROUPS.flatMap((group) => group.kinds)
    expect(new Set(listed).size).toBe(listed.length)
    expect([...listed].sort()).toEqual([...CATALOGUE_KINDS].sort())
  })

  it("keeps the spec's order of rooms", () => {
    expect(KIND_GROUPS.map((group) => group.id)).toEqual([
      'living',
      'bedroom',
      'dining',
      'study',
      'hall-bath',
      'lighting',
    ])
    expect(KIND_GROUPS[0].kinds.slice(0, 2)).toEqual(['sofa', 'sofa_corner'])
  })

  it('names the rooms and the kinds', () => {
    expect(groupName('hall-bath')).toBe('Hall and bath')
    expect(kindLabel('bed')).toBe('Double bed')
    for (const kind of CATALOGUE_KINDS) expect(kindLabel(kind)).not.toBe('')
  })
})
