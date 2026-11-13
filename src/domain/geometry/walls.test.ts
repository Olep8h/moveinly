import { describe, expect, it } from 'vitest'
import { polygonArea, polygonPerimeter } from './polygon'
import { distance } from './vec'
import { MITRE_LIMIT, roomOuterOutline, roomWalls } from './walls'
import type { Point } from './vec'
import type { WallSourcePoint } from './walls'

const T = 150

function room(...coords: Array<[number, number, number?]>): {
  points: WallSourcePoint[]
} {
  return {
    points: coords.map(([x, y, wallThickness], index) => ({
      id: `p${index + 1}`,
      x,
      y,
      ...(wallThickness === undefined ? {} : { wallThickness }),
    })),
  }
}

function reversed(source: { points: WallSourcePoint[] }): {
  points: WallSourcePoint[]
} {
  return { points: [...source.points].reverse() }
}

/** Order-independent view of a point list. */
function sorted(points: ReadonlyArray<Point>): Array<[number, number]> {
  return points
    .map((p): [number, number] => [Math.round(p.x), Math.round(p.y)])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
}

function allFinite(points: ReadonlyArray<Point>): boolean {
  return points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
}

const RECT = room([0, 0], [4000, 0], [4000, 3000], [0, 3000])
const L_SHAPE = room(
  [0, 0],
  [4000, 0],
  [4000, 2000],
  [2000, 2000],
  [2000, 4000],
  [0, 4000],
)
const RECT_OUTLINE: Array<[number, number]> = [
  [-150, -150],
  [-150, 3150],
  [4150, -150],
  [4150, 3150],
]

describe('roomWalls', () => {
  it('returns one wall per edge, tagged with the id of the edge start point', () => {
    const walls = roomWalls(RECT, T)
    expect(walls.map((wall) => wall.pointId)).toEqual(['p1', 'p2', 'p3', 'p4'])
    expect(walls.every((wall) => wall.thickness === T)).toBe(true)
  })

  it('builds each wall as edge start, edge end, outer end, outer start', () => {
    expect(roomWalls(RECT, T)[0].polygon).toEqual([
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4150, y: -150 },
      { x: -150, y: -150 },
    ])
  })

  it('puts walls outside the room for either point order', () => {
    for (const source of [RECT, reversed(RECT)]) {
      const walls = roomWalls(source, T)
      const wallArea = walls.reduce(
        (sum, wall) => sum + polygonArea(wall.polygon),
        0,
      )
      expect(wallArea).toBeCloseTo(4300 * 3300 - 4000 * 3000, 3)
    }
  })

  it('uses the thickness override of an edge', () => {
    const walls = roomWalls(
      room([0, 0, 300], [4000, 0], [4000, 3000], [0, 3000]),
      T,
    )
    expect(walls.map((wall) => wall.thickness)).toEqual([300, 150, 150, 150])
    expect(walls[0].polygon).toEqual([
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4150, y: -300 },
      { x: -150, y: -300 },
    ])
    // The neighbours keep their own thickness and meet the thicker wall at its outer corners.
    expect(walls[1].polygon[3]).toEqual({ x: 4150, y: -300 })
    expect(walls[1].polygon[2]).toEqual({ x: 4150, y: 3150 })
    expect(walls[3].polygon[2]).toEqual({ x: -150, y: -300 })
  })

  it('returns nothing for degenerate input', () => {
    expect(roomWalls(room([0, 0], [10, 0]), T)).toEqual([])
    expect(roomWalls(room([0, 0], [10, 0], [20, 0]), T)).toEqual([])
    expect(roomOuterOutline(room([0, 0], [10, 0]), T)).toEqual([])
  })
})

describe('roomOuterOutline', () => {
  it('offsets a rectangle outward', () => {
    const outline = roomOuterOutline(RECT, T)
    expect(sorted(outline)).toEqual(RECT_OUTLINE)
    expect(polygonArea(outline)).toBeCloseTo(4300 * 3300, 3)
  })

  it('gives the same outline for the reversed point order', () => {
    expect(sorted(roomOuterOutline(reversed(RECT), T))).toEqual(RECT_OUTLINE)
  })

  it('handles a concave room', () => {
    for (const source of [L_SHAPE, reversed(L_SHAPE)]) {
      const outline = roomOuterOutline(source, T)
      expect(outline).toHaveLength(6)
      // 5 convex corners add a square each, the reflex corner removes one.
      const expected =
        polygonArea(source.points) +
        polygonPerimeter(source.points) * T +
        4 * T * T
      expect(polygonArea(outline)).toBeCloseTo(expected, 3)
    }
  })

  it('keeps the same shape with a redundant vertex on a straight edge', () => {
    const withMidpoint = room(
      [0, 0],
      [2000, 0],
      [4000, 0],
      [4000, 3000],
      [0, 3000],
    )
    const outline = roomOuterOutline(withMidpoint, T)
    expect(allFinite(outline)).toBe(true)
    expect(polygonArea(outline)).toBeCloseTo(4300 * 3300, 3)
    expect(sorted(outline)).toEqual(
      [...RECT_OUTLINE, [2000, -150]].sort(
        (a, b) => a[0] - b[0] || a[1] - b[1],
      ),
    )
    expect(roomWalls(withMidpoint, T)).toHaveLength(5)
  })

  it('steps the outline where thickness changes on a straight line', () => {
    const outline = roomOuterOutline(
      room([0, 0, 300], [2000, 0], [4000, 0], [4000, 3000], [0, 3000]),
      T,
    )
    expect(sorted(outline)).toEqual([
      [-150, -300],
      [-150, 3150],
      [2000, -300],
      [2000, -150],
      [4150, -150],
      [4150, 3150],
    ])
  })

  it('bevels very sharp corners instead of spiking', () => {
    const spike = room([0, 0], [10000, 0], [0, 200])
    for (const source of [spike, reversed(spike)]) {
      const outline = roomOuterOutline(source, T)
      expect(allFinite(outline)).toBe(true)
      const reach = Math.hypot(1, MITRE_LIMIT) * T + 1
      for (const point of outline) {
        const nearest = Math.min(
          ...source.points.map((vertex) => distance(point, vertex)),
        )
        expect(nearest).toBeLessThanOrEqual(reach)
      }
      // The bevel adds a vertex at the sharp corner.
      expect(outline.length).toBeGreaterThan(3)
    }
  })

  it('does not produce NaN for a repeated point', () => {
    const outline = roomOuterOutline(
      room([0, 0], [0, 0], [4000, 0], [4000, 3000], [0, 3000]),
      T,
    )
    expect(allFinite(outline)).toBe(true)
  })
})
