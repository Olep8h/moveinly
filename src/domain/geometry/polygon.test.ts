import { describe, expect, it } from 'vitest'
import {
  boundingBox,
  clipConvex,
  convexHull,
  isSimplePolygon,
  polygonArea,
  polygonCentroid,
  polygonContainsPoint,
  polygonEdges,
  polygonPerimeter,
  signedArea,
} from './polygon'
import type { Point } from './vec'

const pts = (...coords: Array<[number, number]>): Point[] =>
  coords.map(([x, y]) => ({ x, y }))

const RECT = pts([0, 0], [4000, 0], [4000, 3000], [0, 3000])
const L_SHAPE = pts(
  [0, 0],
  [4000, 0],
  [4000, 2000],
  [2000, 2000],
  [2000, 4000],
  [0, 4000],
)
const BOW_TIE = pts([0, 0], [10, 10], [10, 0], [0, 10])

describe('area and perimeter', () => {
  it('measures a rectangle', () => {
    expect(polygonArea(RECT)).toBe(12_000_000)
    expect(polygonPerimeter(RECT)).toBe(14000)
  })

  it('measures a concave polygon', () => {
    expect(polygonArea(L_SHAPE)).toBe(12_000_000)
    expect(polygonPerimeter(L_SHAPE)).toBe(16000)
  })

  it('gives opposite signed areas for opposite point orders', () => {
    expect(signedArea(RECT)).toBe(12_000_000)
    expect(signedArea([...RECT].reverse())).toBe(-12_000_000)
    expect(polygonArea([...RECT].reverse())).toBe(12_000_000)
  })

  it('returns 0 for degenerate input', () => {
    expect(polygonArea([])).toBe(0)
    expect(polygonArea(pts([0, 0], [10, 0]))).toBe(0)
    expect(polygonArea(pts([0, 0], [10, 0], [20, 0]))).toBe(0)
    expect(polygonPerimeter([])).toBe(0)
  })
})

describe('polygonEdges', () => {
  it('includes the closing edge', () => {
    const edges = polygonEdges(RECT)
    expect(edges).toHaveLength(4)
    expect(edges[3]).toEqual({ a: { x: 0, y: 3000 }, b: { x: 0, y: 0 } })
  })

  it('returns no edges for fewer than 2 points', () => {
    expect(polygonEdges(pts([1, 1]))).toEqual([])
  })
})

describe('boundingBox', () => {
  it('covers all points', () => {
    expect(boundingBox(L_SHAPE)).toEqual({
      minX: 0,
      minY: 0,
      maxX: 4000,
      maxY: 4000,
    })
  })

  it('is null without points', () => {
    expect(boundingBox([])).toBeNull()
  })
})

describe('polygonCentroid', () => {
  it('finds the centre of a rectangle', () => {
    expect(polygonCentroid(RECT)).toEqual({ x: 2000, y: 1500 })
    expect(polygonCentroid([...RECT].reverse())).toEqual({ x: 2000, y: 1500 })
  })

  it('uses the area centroid, not the vertex average', () => {
    // Three 2000x2000 squares centred at (1000,1000), (3000,1000), (1000,3000).
    const centroid = polygonCentroid(L_SHAPE)
    expect(centroid.x).toBeCloseTo(5000 / 3, 6)
    expect(centroid.y).toBeCloseTo(5000 / 3, 6)
  })

  it('falls back to the vertex average for zero area', () => {
    expect(polygonCentroid(pts([0, 0], [10, 0], [20, 0]))).toEqual({
      x: 10,
      y: 0,
    })
  })
})

describe('polygonContainsPoint', () => {
  it('distinguishes inside from outside in a concave polygon', () => {
    expect(polygonContainsPoint(L_SHAPE, { x: 1000, y: 3000 })).toBe(true)
    expect(polygonContainsPoint(L_SHAPE, { x: 3000, y: 3000 })).toBe(false)
    expect(polygonContainsPoint(L_SHAPE, { x: -1, y: 1000 })).toBe(false)
  })

  it('counts the boundary as inside', () => {
    expect(polygonContainsPoint(L_SHAPE, { x: 4000, y: 1000 })).toBe(true)
    expect(polygonContainsPoint(L_SHAPE, { x: 0, y: 0 })).toBe(true)
    expect(polygonContainsPoint(L_SHAPE, { x: 2000, y: 3000 })).toBe(true)
  })

  it('is not fooled by a ray passing through a vertex', () => {
    const diamond = pts([0, -10], [10, 0], [0, 10], [-10, 0])
    expect(polygonContainsPoint(diamond, { x: -5, y: 0 })).toBe(true)
    expect(polygonContainsPoint(diamond, { x: -20, y: 0 })).toBe(false)
    expect(polygonContainsPoint(diamond, { x: -20, y: 10 })).toBe(false)
  })
})

describe('isSimplePolygon', () => {
  it('accepts convex and concave polygons in either order', () => {
    expect(isSimplePolygon(RECT)).toBe(true)
    expect(isSimplePolygon([...RECT].reverse())).toBe(true)
    expect(isSimplePolygon(L_SHAPE)).toBe(true)
    expect(isSimplePolygon([...L_SHAPE].reverse())).toBe(true)
  })

  it('accepts a redundant vertex on a straight edge', () => {
    expect(
      isSimplePolygon(
        pts([0, 0], [2000, 0], [4000, 0], [4000, 3000], [0, 3000]),
      ),
    ).toBe(true)
  })

  it('rejects a self-intersecting polygon', () => {
    expect(isSimplePolygon(BOW_TIE)).toBe(false)
  })

  it('rejects degenerate input', () => {
    expect(isSimplePolygon(pts([0, 0], [10, 0]))).toBe(false)
    expect(isSimplePolygon(pts([0, 0], [10, 0], [20, 0]))).toBe(false)
    expect(
      isSimplePolygon(pts([0, 0], [0, 0], [4000, 0], [4000, 3000], [0, 3000])),
    ).toBe(false)
  })

  it('rejects an edge that folds back onto the previous one', () => {
    expect(
      isSimplePolygon(
        pts([0, 0], [4000, 0], [2000, 0], [2000, 3000], [0, 3000]),
      ),
    ).toBe(false)
  })

  it('rejects a vertex touching a non-adjacent edge', () => {
    expect(
      isSimplePolygon(
        pts([0, 0], [4000, 0], [4000, 3000], [2000, 0], [0, 3000]),
      ),
    ).toBe(false)
  })

  it('rejects non-adjacent edges that overlap along a line', () => {
    expect(
      isSimplePolygon(
        pts(
          [0, 0],
          [10, 0],
          [10, 10],
          [4, 10],
          [4, 0],
          [6, 0],
          [6, -10],
          [0, -10],
        ),
      ),
    ).toBe(false)
  })
})

describe('clipConvex', () => {
  const square = pts([0, 0], [10, 0], [10, 10], [0, 10])
  const shifted = (dx: number, dy: number) =>
    square.map((p) => ({ x: p.x + dx, y: p.y + dy }))

  it('gives the shared part of two squares', () => {
    expect(boundingBox(clipConvex(square, shifted(5, 5)))).toEqual({
      minX: 5,
      maxX: 10,
      minY: 5,
      maxY: 10,
    })
  })

  it('gives nothing for squares apart, whatever the winding', () => {
    expect(clipConvex(square, shifted(20, 0))).toEqual([])
    expect(
      boundingBox(clipConvex(square, [...shifted(5, 0)].reverse())),
    ).toEqual({ minX: 5, maxX: 10, minY: 0, maxY: 10 })
  })
})

describe('convexHull', () => {
  it('keeps the outer points of a set, dropping the inner ones', () => {
    const hull = convexHull(
      pts([0, 0], [10, 0], [5, 5], [10, 10], [0, 10], [3, 2]),
    )
    expect(hull).toHaveLength(4)
    expect(boundingBox(hull)).toEqual({ minX: 0, maxX: 10, minY: 0, maxY: 10 })
    expect(polygonArea(hull)).toBe(100)
  })
})
