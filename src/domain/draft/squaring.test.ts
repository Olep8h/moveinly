import { describe, expect, it } from 'vitest'
import { contourOf, squareContours, tidyContour } from './squaring'
import type { Point } from '../geometry/vec'

const rect = (x: number, y: number, w: number, h: number): Point[] => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
]

function rotate(points: Point[], degrees: number): Point[] {
  const a = (degrees * Math.PI) / 180
  return points.map((p) => ({
    x: p.x * Math.cos(a) - p.y * Math.sin(a),
    y: p.x * Math.sin(a) + p.y * Math.cos(a),
  }))
}

function angleOf(a: Point, b: Point): number {
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
}

function squared(contours: Point[][]): Array<Point[] | null> {
  const { classes, rooms } = squareContours(contours)
  return rooms.map((edges) => (edges ? contourOf(edges, classes) : null))
}

describe('tidyContour', () => {
  it('drops repeated points, a closing repeat and points on a straight line', () => {
    const tidy = tidyContour(
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 500, y: 1 },
        { x: 1000, y: 0 },
        { x: 1000, y: 800 },
        { x: 0, y: 800 },
        { x: 0, y: 0 },
      ],
      5,
    )
    expect(tidy).toEqual([
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 1000, y: 800 },
      { x: 0, y: 800 },
    ])
  })

  it('keeps a point that turns back, even when it is on the line', () => {
    const tidy = tidyContour(
      [
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
        { x: 500, y: 0 },
        { x: 500, y: 500 },
      ],
      5,
    )
    expect(tidy).toHaveLength(4)
  })
})

describe('squareContours', () => {
  it('makes a slightly crooked room exactly rectangular, where it was drawn', () => {
    const [room] = squared([
      [
        { x: 2, y: -3 },
        { x: 4001, y: 4 },
        { x: 3998, y: 3002 },
        { x: -1, y: 2997 },
      ],
    ])
    expect(room).not.toBeNull()
    const [a, b, c, d] = room ?? []
    expect(a.y).toBeCloseTo(b.y, 9)
    expect(c.y).toBeCloseTo(d.y, 9)
    expect(a.x).toBeCloseTo(d.x, 9)
    expect(b.x).toBeCloseTo(c.x, 9)
    expect(Math.abs(a.y)).toBeLessThan(5)
    expect(Math.abs(c.y - 3000)).toBeLessThan(5)
  })

  it('keeps a plan drawn turned a little as it is, with right angles', () => {
    const [room] = squared([rotate(rect(0, 0, 4000, 3000), 2)])
    const [a, b, c] = room ?? []
    expect(angleOf(a, b)).toBeCloseTo(2, 6)
    expect(angleOf(b, c)).toBeCloseTo(92, 6)
  })

  it('leaves a slanted wall slanted and squares the rest', () => {
    const [room] = squared([
      [
        { x: 0, y: 0 },
        { x: 3000, y: 3 },
        { x: 4000, y: 1000 },
        { x: 4002, y: 3000 },
        { x: 0, y: 3001 },
      ],
    ])
    expect(room).toHaveLength(5)
    const [a, b, c, d, e] = room ?? []
    expect(a.y).toBeCloseTo(b.y, 9)
    expect(angleOf(b, c)).toBeGreaterThan(40)
    expect(angleOf(b, c)).toBeLessThan(50)
    expect(c.x).toBeCloseTo(d.x, 9)
    expect(d.y).toBeCloseTo(e.y, 9)
  })

  it('takes two near-straight pieces of one wall as one wall', () => {
    const [room] = squared([
      [
        { x: 0, y: 0 },
        { x: 2000, y: 40 },
        { x: 4000, y: 0 },
        { x: 4000, y: 3000 },
        { x: 0, y: 3000 },
      ],
    ])
    expect(room).toHaveLength(4)
  })

  it('drops a jog too small to be a wall', () => {
    const [room] = squared([
      [
        { x: 0, y: 0 },
        { x: 2000, y: 0 },
        { x: 2000, y: 20 },
        { x: 4000, y: 20 },
        { x: 4000, y: 3000 },
        { x: 0, y: 3000 },
      ],
    ])
    expect(room).toHaveLength(4)
  })

  it('keeps a real step in a wall', () => {
    const [room] = squared([
      [
        { x: 0, y: 0 },
        { x: 2000, y: 0 },
        { x: 2000, y: 600 },
        { x: 4000, y: 600 },
        { x: 4000, y: 3000 },
        { x: 0, y: 3000 },
      ],
    ])
    expect(room).toHaveLength(6)
  })

  it('gives every room the same main directions', () => {
    const { classes } = squareContours([
      rect(0, 0, 3000, 3000),
      rect(3150, 0, 2000, 3000),
    ])
    expect(classes[0]).toEqual({ x: 1, y: 0 })
  })

  it('gives up on a contour with fewer than three walls', () => {
    const { rooms } = squareContours([
      [
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
        { x: 0, y: 5 },
      ],
    ])
    expect(rooms[0]).toBeNull()
  })
})
