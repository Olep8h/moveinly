import { describe, expect, it } from 'vitest'
import {
  handlePoint,
  isHandleShown,
  nudgedHandlePoint,
  rotationTowards,
} from './itemHandles'

const sofa = { x: 1000, y: 1000, width: 2000, depth: 1000, rotation: 0 }
const round = (point: { x: number; y: number }) => ({
  x: Math.round(point.x),
  y: Math.round(point.y),
})

describe('handles of an item', () => {
  it('puts a handle on a corner or the middle of a side, turned with the item', () => {
    expect(handlePoint(sofa, { x: 1, y: 1 })).toEqual({ x: 2000, y: 1500 })
    expect(handlePoint(sofa, { x: 0, y: -1 })).toEqual({ x: 1000, y: 500 })
    // A quarter turn clockwise: the right side now points down the screen.
    expect(
      round(handlePoint({ ...sofa, rotation: 90 }, { x: 1, y: 0 })),
    ).toEqual({
      x: 1000,
      y: 2000,
    })
  })

  it('shows a side handle only where there is room for it', () => {
    // 10 px per 100 mm: the depth of the sofa is 100 px, enough.
    expect(isHandleShown(sofa, { x: 1, y: 0 }, 0.1)).toBe(true)
    // Zoomed out, the short side has no room; corners always have theirs.
    expect(isHandleShown(sofa, { x: 1, y: 0 }, 0.02)).toBe(false)
    expect(isHandleShown(sofa, { x: 0, y: 1 }, 0.02)).toBe(false)
    expect(isHandleShown(sofa, { x: 0, y: 1 }, 0.03)).toBe(true)
    expect(isHandleShown(sofa, { x: 1, y: 1 }, 0.001)).toBe(true)
  })

  it('pushes a handle along the side nearest to the arrow', () => {
    const right = { x: 1, y: 0 } as const
    expect(nudgedHandlePoint(sofa, right, { x: 1, y: 0 }, 10)).toEqual({
      x: 2010,
      y: 1000,
    })
    expect(nudgedHandlePoint(sofa, right, { x: 0, y: -1 }, 100)).toEqual({
      x: 2000,
      y: 900,
    })
    // Turned by 30 degrees, the right arrow still moves the handle a whole step, along the width.
    const turned = { ...sofa, rotation: 30 }
    const before = handlePoint(turned, right)
    const after = nudgedHandlePoint(turned, right, { x: 1, y: 0 }, 10)
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeCloseTo(10)
    expect((after.y - before.y) / (after.x - before.x)).toBeCloseTo(
      Math.tan(Math.PI / 6),
    )
  })

  it('turns the back of an item towards the pointer, in steps', () => {
    const centre = { x: 100, y: 100 }
    expect(rotationTowards(centre, { x: 100, y: 0 }, false)).toBe(0)
    expect(rotationTowards(centre, { x: 200, y: 100 }, false)).toBe(90)
    expect(rotationTowards(centre, { x: 100, y: 200 }, false)).toBe(180)
    expect(rotationTowards(centre, { x: 0, y: 100 }, false)).toBe(-90)
    // 20 degrees: a step of fifteen, or exact with snapping off.
    const twenty = {
      x: 100 + Math.sin(Math.PI / 9) * 50,
      y: 100 - Math.cos(Math.PI / 9) * 50,
    }
    expect(rotationTowards(centre, twenty, false)).toBe(15)
    expect(rotationTowards(centre, twenty, true)).toBe(20)
    expect(rotationTowards(centre, centre, false)).toBeNull()
  })
})
