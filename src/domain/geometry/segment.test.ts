import { describe, expect, it } from 'vitest'
import {
  closestPointOnSegment,
  distanceToSegment,
  lineIntersection,
  segmentIntersection,
  segmentLength,
} from './segment'
import type { Segment } from './segment'

const seg = (ax: number, ay: number, bx: number, by: number): Segment => ({
  a: { x: ax, y: ay },
  b: { x: bx, y: by },
})

describe('segment', () => {
  it('measures length', () => {
    expect(segmentLength(seg(0, 0, 3, 4))).toBe(5)
  })

  it('finds the closest point, clamped to the ends', () => {
    expect(closestPointOnSegment({ x: 5, y: 5 }, seg(0, 0, 10, 0))).toEqual({
      x: 5,
      y: 0,
    })
    expect(closestPointOnSegment({ x: -3, y: 4 }, seg(0, 0, 10, 0))).toEqual({
      x: 0,
      y: 0,
    })
    expect(closestPointOnSegment({ x: 30, y: 4 }, seg(0, 0, 10, 0))).toEqual({
      x: 10,
      y: 0,
    })
  })

  it('returns the start for a zero-length segment', () => {
    expect(closestPointOnSegment({ x: 5, y: 5 }, seg(1, 1, 1, 1))).toEqual({
      x: 1,
      y: 1,
    })
  })

  it('measures distance from a point', () => {
    expect(distanceToSegment({ x: -3, y: 4 }, seg(0, 0, 10, 0))).toBe(5)
    expect(distanceToSegment({ x: 5, y: 0 }, seg(0, 0, 10, 0))).toBe(0)
  })
})

describe('lineIntersection', () => {
  it('intersects infinite lines', () => {
    expect(
      lineIntersection(
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 5, y: -7 },
        { x: 0, y: 1 },
      ),
    ).toEqual({
      x: 5,
      y: 0,
    })
  })

  it('returns null for parallel lines', () => {
    expect(
      lineIntersection(
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 0, y: 1 },
        { x: 2, y: 0 },
      ),
    ).toBeNull()
  })
})

describe('segmentIntersection', () => {
  it('finds a crossing point', () => {
    expect(segmentIntersection(seg(0, 0, 10, 10), seg(0, 10, 10, 0))).toEqual({
      x: 5,
      y: 5,
    })
  })

  it('counts touching ends', () => {
    expect(segmentIntersection(seg(0, 0, 10, 0), seg(10, 0, 10, 10))).toEqual({
      x: 10,
      y: 0,
    })
  })

  it('returns null when the segments do not reach each other', () => {
    expect(segmentIntersection(seg(0, 0, 4, 0), seg(5, -1, 5, 1))).toBeNull()
  })

  it('returns null when the crossing point lies beyond the second segment', () => {
    expect(segmentIntersection(seg(0, 0, 10, 0), seg(5, 1, 5, 10))).toBeNull()
  })

  it('returns null for parallel and collinear segments', () => {
    expect(segmentIntersection(seg(0, 0, 10, 0), seg(0, 1, 10, 1))).toBeNull()
    expect(segmentIntersection(seg(0, 0, 10, 0), seg(5, 0, 15, 0))).toBeNull()
  })
})
