import { describe, expect, it } from 'vitest'
import { cutAt, framing } from './geometry'

const prism = (from: number, to: number) => ({
  footprint: [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 1000 },
  ],
  from,
  to,
})

describe('3D geometry helpers', () => {
  it('cuts a solid at a height', () => {
    const wall = prism(0, 2600)
    expect(cutAt(wall, 1000)).toEqual({ ...wall, to: 1000 })
    // Lower than the cut: left as it is, the very same object.
    const sill = prism(0, 900)
    expect(cutAt(sill, 1000)).toBe(sill)
    // A lintel that starts above the cut is gone.
    expect(cutAt(prism(2000, 2600), 1000)).toBeNull()
    expect(cutAt(wall, Infinity)).toBe(wall)
  })

  it('looks at the middle of the plan from the front and above', () => {
    const frame = framing({
      minX: 0,
      minY: 0,
      maxX: 6000,
      maxY: 4000,
      height: 2600,
    })
    expect(frame.size).toBe(6)
    expect(frame.target.toArray()).toEqual([3, 0, 2])
    expect(frame.position.y).toBeGreaterThan(2.6)
    expect(frame.position.z).toBeGreaterThan(frame.target.z)
    // A view as tall as a phone held upright stands further back, so the width fits.
    const bounds = { minX: 0, minY: 0, maxX: 8650, maxY: 4000, height: 2600 }
    const wide = framing(bounds)
    const narrow = framing(bounds, { aspect: 0.5, fovDegrees: 45 })
    expect(narrow.target.toArray()).toEqual(wide.target.toArray())
    expect(narrow.position.distanceTo(narrow.target)).toBeGreaterThan(
      1.5 * wide.position.distanceTo(wide.target),
    )
    // Wide enough, nothing changes.
    expect(framing(bounds, { aspect: 2, fovDegrees: 45 }).position).toEqual(
      wide.position,
    )
    // A tiny plan is still looked at from a sensible distance.
    expect(
      framing({ minX: 0, minY: 0, maxX: 500, maxY: 500, height: 2600 }).size,
    ).toBe(2)
  })
})
