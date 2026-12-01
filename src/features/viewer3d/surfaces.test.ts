import { describe, expect, it } from 'vitest'
import { SURFACE_FINISHES } from '#/domain'
import { SURFACES } from './surfaces'

describe('surfaces of the 3D view', () => {
  it('has a surface for every finish, within what a standard material takes', () => {
    for (const finish of SURFACE_FINISHES) {
      const { roughness, metalness } = SURFACES[finish]
      expect(roughness, finish).toBeGreaterThanOrEqual(0)
      expect(roughness, finish).toBeLessThanOrEqual(1)
      // The view is lit mostly by ambient light: a fully metallic surface would be black.
      expect(metalness, finish).toBeGreaterThanOrEqual(0)
      expect(metalness, finish).toBeLessThanOrEqual(0.5)
    }
  })

  it('keeps plain items as they were, and tells the materials apart', () => {
    expect(SURFACES.plain).toEqual({ roughness: 0.9, metalness: 0 })
    expect(SURFACES.metal.metalness).toBeGreaterThan(0)
    expect(SURFACES.leather.roughness).toBeLessThan(SURFACES.fabric.roughness)
    expect(SURFACES.wood.roughness).toBeLessThan(SURFACES.fabric.roughness)
  })
})
