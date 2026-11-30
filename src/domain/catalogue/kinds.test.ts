import { describe, expect, it } from 'vitest'
import { CATALOGUE_KINDS, catalogueKindsFor } from './kinds'

describe('catalogueKindsFor', () => {
  it('a sofa also searches sofa beds; a corner sofa only corner sofas', () => {
    expect(catalogueKindsFor('sofa')).toEqual(['sofa', 'sofa_bed'])
    expect(catalogueKindsFor('sofa_corner')).toEqual(['sofa_corner'])
    expect(catalogueKindsFor('bed')).toEqual(['bed'])
  })

  it('every catalogue kind is searched from an item of its own kind', () => {
    for (const kind of CATALOGUE_KINDS)
      expect(catalogueKindsFor(kind)).toContain(kind)
  })

  it('nothing for a kind the catalogue does not have', () => {
    expect(catalogueKindsFor('generic')).toEqual([])
    expect(catalogueKindsFor('plant')).toEqual([])
  })
})
