import { distanceToSegment } from './segment'
import { EPSILON, cross, distance, dot, sub } from './vec'
import type { Segment } from './segment'
import type { Point } from './vec'

export interface BoundingBox {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

type Points = ReadonlyArray<Point>

/**
 * Shoelace area with a sign that depends on the point order.
 * Positive means the points run clockwise on screen (Y grows down).
 */
export function signedArea(points: Points): number {
  if (points.length < 3) return 0
  let sum = 0
  for (let i = 0; i < points.length; i++) {
    sum += cross(points[i], points[(i + 1) % points.length])
  }
  // Adding 0 turns -0 into 0.
  return sum / 2 + 0
}

/** Area in square millimetres, regardless of the point order. */
export function polygonArea(points: Points): number {
  return Math.abs(signedArea(points))
}

/** All edges of the closed polygon, the closing edge included. */
export function polygonEdges(points: Points): Segment[] {
  if (points.length < 2) return []
  return points.map((a, i) => ({ a, b: points[(i + 1) % points.length] }))
}

export function polygonPerimeter(points: Points): number {
  return polygonEdges(points).reduce(
    (sum, edge) => sum + distance(edge.a, edge.b),
    0,
  )
}

export function boundingBox(points: Points): BoundingBox | null {
  if (points.length === 0) return null
  const box = {
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity,
  }
  for (const p of points) {
    box.minX = Math.min(box.minX, p.x)
    box.minY = Math.min(box.minY, p.y)
    box.maxX = Math.max(box.maxX, p.x)
    box.maxY = Math.max(box.maxY, p.y)
  }
  return box
}

/** Area centroid. Falls back to the vertex average when the polygon has no area. */
export function polygonCentroid(points: Points): Point {
  if (points.length === 0) return { x: 0, y: 0 }

  const area = signedArea(points)
  if (Math.abs(area) <= EPSILON) {
    const sum = points.reduce(
      (acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }),
      { x: 0, y: 0 },
    )
    return { x: sum.x / points.length, y: sum.y / points.length }
  }

  let x = 0
  let y = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    const weight = cross(a, b)
    x += (a.x + b.x) * weight
    y += (a.y + b.y) * weight
  }
  return { x: x / (6 * area), y: y / (6 * area) }
}

/** Point-in-polygon test. Points on the boundary count as inside. */
export function polygonContainsPoint(points: Points, p: Point): boolean {
  if (points.length < 3) return false
  if (
    polygonEdges(points).some((edge) => distanceToSegment(p, edge) <= EPSILON)
  )
    return true

  // Ray casting towards +X. The half-open comparison counts each vertex once.
  let inside = false
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    if (a.y > p.y !== b.y > p.y) {
      const xAtRay = a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y)
      if (xAtRay > p.x) inside = !inside
    }
  }
  return inside
}

/** Sign of the turn a -> b -> c: 1, -1, or 0 when collinear. */
function orientation(a: Point, b: Point, c: Point): number {
  const value = cross(sub(b, a), sub(c, a))
  return Math.abs(value) <= EPSILON ? 0 : Math.sign(value)
}

/** For `p` collinear with the segment: is it within the segment's extent? */
function isWithinExtent(p: Point, s: Segment): boolean {
  return (
    p.x >= Math.min(s.a.x, s.b.x) - EPSILON &&
    p.x <= Math.max(s.a.x, s.b.x) + EPSILON &&
    p.y >= Math.min(s.a.y, s.b.y) - EPSILON &&
    p.y <= Math.max(s.a.y, s.b.y) + EPSILON
  )
}

/** Do the segments share at least one point? Covers crossing, touching and collinear overlap. */
function segmentsTouch(s1: Segment, s2: Segment): boolean {
  const o1 = orientation(s1.a, s1.b, s2.a)
  const o2 = orientation(s1.a, s1.b, s2.b)
  const o3 = orientation(s2.a, s2.b, s1.a)
  const o4 = orientation(s2.a, s2.b, s1.b)

  if (o1 !== o2 && o3 !== o4) return true
  return (
    (o1 === 0 && isWithinExtent(s2.a, s1)) ||
    (o2 === 0 && isWithinExtent(s2.b, s1)) ||
    (o3 === 0 && isWithinExtent(s1.a, s2)) ||
    (o4 === 0 && isWithinExtent(s1.b, s2))
  )
}

/**
 * True when the points form a valid room contour: at least 3 points, non-zero area,
 * no zero-length edge, and no edge crossing, touching or overlapping another one
 * (apart from neighbours meeting at their shared vertex).
 */
export function isSimplePolygon(points: Points): boolean {
  const count = points.length
  if (count < 3) return false
  if (polygonArea(points) <= EPSILON) return false

  const edges = polygonEdges(points)
  if (edges.some((edge) => distance(edge.a, edge.b) <= EPSILON)) return false

  for (let i = 0; i < count; i++) {
    // Neighbours share a vertex; they must not fold back onto each other.
    const next = edges[(i + 1) % count]
    const direction = sub(edges[i].b, edges[i].a)
    const nextDirection = sub(next.b, next.a)
    if (
      orientation(edges[i].a, edges[i].b, next.b) === 0 &&
      dot(direction, nextDirection) < 0
    ) {
      return false
    }

    for (let j = i + 2; j < count; j++) {
      const isClosingNeighbour = i === 0 && j === count - 1
      if (!isClosingNeighbour && segmentsTouch(edges[i], edges[j])) return false
    }
  }
  return true
}

/**
 * The part two convex polygons share (Sutherland–Hodgman), as a convex polygon; empty when they
 * share no area. Either point order is accepted for both.
 */
export function clipConvex(subject: Points, clip: Points): Point[] {
  const turn = Math.sign(signedArea(clip))
  if (turn === 0 || subject.length < 3) return []
  let result: Point[] = [...subject]
  for (let index = 0; index < clip.length && result.length > 0; index++) {
    const a = clip[index]
    const b = clip[(index + 1) % clip.length]
    const edge = sub(b, a)
    const side = (p: Point) => cross(edge, sub(p, a)) * turn
    const input = result
    result = []
    input.forEach((current, i) => {
      const previous = input[(i + input.length - 1) % input.length]
      const sideCurrent = side(current)
      const sidePrevious = side(previous)
      if (sideCurrent >= 0 !== sidePrevious >= 0) {
        // The edge of the subject crosses the clipping line: keep the crossing point.
        const share = sidePrevious / (sidePrevious - sideCurrent)
        result.push({
          x: previous.x + (current.x - previous.x) * share,
          y: previous.y + (current.y - previous.y) * share,
        })
      }
      if (sideCurrent >= 0) result.push(current)
    })
  }
  return result.length >= 3 && Math.abs(signedArea(result)) > EPSILON
    ? result
    : []
}

/** The smallest convex polygon around a set of points (monotone chain). */
export function convexHull(points: Points): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  if (sorted.length < 3) return sorted
  const half = (list: Point[]) => {
    const chain: Point[] = []
    for (const point of list) {
      while (
        chain.length >= 2 &&
        cross(
          sub(chain[chain.length - 1], chain[chain.length - 2]),
          sub(point, chain[chain.length - 2]),
        ) <= 0
      )
        chain.pop()
      chain.push(point)
    }
    chain.pop()
    return chain
  }
  return [...half(sorted), ...half([...sorted].reverse())]
}
