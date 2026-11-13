import { describe, expect, it } from 'vitest'
import { setEdgeLength, translatePoints } from './polygonEdit'
import type { Point } from './vec'

const pts = (...coords: Array<[number, number]>): Point[] =>
  coords.map(([x, y]) => ({ x, y }))
const coords = (points: ReadonlyArray<Point>) => points.map((p) => [p.x, p.y])

const RECT = pts([0, 0], [4000, 0], [4000, 3000], [0, 3000])

describe('translatePoints', () => {
  it('moves every point and keeps extra properties', () => {
    const moved = translatePoints([{ id: 'a', x: 1, y: 2 }], { x: 10, y: -5 })
    expect(moved).toEqual([{ id: 'a', x: 11, y: -3 }])
  })

  it('rounds to integer millimetres', () => {
    expect(translatePoints(pts([0, 0]), { x: 0.6, y: -0.4 })).toEqual([
      { x: 1, y: 0 },
    ])
  })
})

describe('setEdgeLength', () => {
  it('keeps a rectangle rectangular: the far side moves as a whole', () => {
    expect(coords(setEdgeLength(RECT, 0, 5000))).toEqual([
      [0, 0],
      [5000, 0],
      [5000, 3000],
      [0, 3000],
    ])
    expect(coords(setEdgeLength(RECT, 1, 2000))).toEqual([
      [0, 0],
      [4000, 0],
      [4000, 2000],
      [0, 2000],
    ])
  })

  it('keeps the start point of the edge fixed, also for the closing edge', () => {
    // Edge 3 runs from (0,3000) up to (0,0); growing it pushes the top side up.
    expect(coords(setEdgeLength(RECT, 3, 3500))).toEqual([
      [0, -500],
      [4000, -500],
      [4000, 3000],
      [0, 3000],
    ])
  })

  it('works for the reversed point order', () => {
    const reversed = [...RECT].reverse() // (0,3000) (4000,3000) (4000,0) (0,0)
    expect(coords(setEdgeLength(reversed, 0, 5000))).toEqual([
      [0, 3000],
      [5000, 3000],
      [5000, 0],
      [0, 0],
    ])
  })

  it('moves only the end point when the opposite edge is not parallel', () => {
    const triangle = pts([0, 0], [3000, 0], [0, 4000])
    expect(coords(setEdgeLength(triangle, 0, 6000))).toEqual([
      [0, 0],
      [6000, 0],
      [0, 4000],
    ])
  })

  it('handles a diagonal edge and rounds the result', () => {
    const triangle = pts([0, 0], [3000, 4000], [0, 4000])
    expect(coords(setEdgeLength(triangle, 0, 2500))).toEqual([
      [0, 0],
      [1500, 2000],
      [0, 4000],
    ])
  })

  it('keeps extra point properties', () => {
    const withIds = RECT.map((p, index) => ({ ...p, id: `p${index}` }))
    expect(setEdgeLength(withIds, 0, 5000).map((p) => p.id)).toEqual([
      'p0',
      'p1',
      'p2',
      'p3',
    ])
  })

  it('returns the points unchanged for unusable input', () => {
    expect(setEdgeLength(RECT, 0, 0)).toEqual(RECT)
    expect(setEdgeLength(RECT, 0, -100)).toEqual(RECT)
    expect(setEdgeLength(RECT, 0, NaN)).toEqual(RECT)
    expect(setEdgeLength(RECT, 7, 1000)).toEqual(RECT)
    expect(setEdgeLength(pts([0, 0], [0, 0], [10, 10]), 0, 1000)).toEqual(
      pts([0, 0], [0, 0], [10, 10]),
    )
  })
})
