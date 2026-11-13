import { describe, expect, it } from 'vitest'
import {
  findWallAt,
  resizeWall,
  wallCentreLength,
  wallPolygon,
} from './freeWall'

const horizontal = { a: { x: 0, y: 0 }, b: { x: 2000, y: 0 }, thickness: 100 }

describe('wallPolygon', () => {
  it('is the centre line widened by half the thickness on each side', () => {
    expect(wallPolygon(horizontal)).toEqual([
      { x: 0, y: -50 },
      { x: 2000, y: -50 },
      { x: 2000, y: 50 },
      { x: 0, y: 50 },
    ])
  })

  it('follows a diagonal wall', () => {
    const polygon = wallPolygon({
      a: { x: 0, y: 0 },
      b: { x: 300, y: 400 },
      thickness: 100,
    })
    // Direction (0.6, 0.8); the left-hand normal on screen is (0.8, -0.6).
    expect(polygon[0].x).toBeCloseTo(40)
    expect(polygon[0].y).toBeCloseTo(-30)
    expect(polygon[2].x).toBeCloseTo(260)
    expect(polygon[2].y).toBeCloseTo(430)
  })

  it('is empty for a wall without length', () => {
    expect(
      wallPolygon({ a: { x: 5, y: 5 }, b: { x: 5, y: 5 }, thickness: 100 }),
    ).toEqual([])
  })
})

describe('wallCentreLength', () => {
  it('measures the centre line', () => {
    expect(wallCentreLength({ a: { x: 0, y: 0 }, b: { x: 300, y: 400 } })).toBe(
      500,
    )
  })
})

describe('resizeWall', () => {
  it('keeps the start and the direction, and moves the end', () => {
    expect(resizeWall(horizontal, 3500)).toEqual({
      ...horizontal,
      b: { x: 3500, y: 0 },
    })
  })

  it('rounds the new end to integer millimetres', () => {
    const wall = { a: { x: 0, y: 0 }, b: { x: 300, y: 400 }, thickness: 100 }
    expect(resizeWall(wall, 1001).b).toEqual({ x: 601, y: 801 })
  })

  it('leaves a wall without direction alone', () => {
    const wall = { a: { x: 1, y: 1 }, b: { x: 1, y: 1 }, thickness: 100 }
    expect(resizeWall(wall, 500)).toBe(wall)
  })
})

describe('findWallAt', () => {
  const walls = [
    { id: 'first', ...horizontal },
    {
      id: 'second',
      a: { x: 1000, y: -1000 },
      b: { x: 1000, y: 1000 },
      thickness: 100,
    },
  ]

  it('finds the wall under a point', () => {
    expect(findWallAt(walls, { x: 200, y: 40 })?.id).toBe('first')
  })

  it('prefers the wall drawn last where two cross', () => {
    expect(findWallAt(walls, { x: 1000, y: 0 })?.id).toBe('second')
  })

  it('reaches a little past a thin wall when given a tolerance', () => {
    expect(findWallAt(walls, { x: 200, y: 80 })).toBeNull()
    expect(findWallAt(walls, { x: 200, y: 80 }, 40)?.id).toBe('first')
  })

  it('returns null on empty space', () => {
    expect(findWallAt(walls, { x: 200, y: 500 })).toBeNull()
  })
})
