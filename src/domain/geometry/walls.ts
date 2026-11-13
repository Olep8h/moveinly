import { signedArea } from './polygon'
import { lineIntersection } from './segment'
import {
  EPSILON,
  add,
  distance,
  normalize,
  pointsEqual,
  scale,
  sub,
} from './vec'
import type { Point } from './vec'

/**
 * How far an outer corner may reach from its room vertex, as a multiple of wall thickness.
 * Sharper corners are bevelled so a wall cannot spike.
 */
export const MITRE_LIMIT = 4

/** A room contour point, structurally compatible with `RoomPoint` from the plan schema. */
export interface WallSourcePoint extends Point {
  id: string
  /** Thickness of the wall on the edge that starts at this point. */
  wallThickness?: number
}

export interface RoomWall {
  /** Id of the start point of the room edge this wall belongs to. */
  pointId: string
  thickness: number
  /** [edge start, edge end, outer end, outer start]. The first two lie on the room contour. */
  polygon: Point[]
}

interface WallSource {
  points: ReadonlyArray<WallSourcePoint>
}

interface OffsetEdge {
  start: Point
  end: Point
  direction: Point
  thickness: number
  /** The edge's ends moved outward by the thickness, before corners are resolved. */
  offsetStart: Point
  offsetEnd: Point
}

function cleanZero(p: Point): Point {
  // Adding 0 turns -0 into 0.
  return { x: p.x + 0, y: p.y + 0 }
}

/** Moves `from` towards `to`, by `maxDistance` at most. */
function moveTowards(from: Point, to: Point, maxDistance: number): Point {
  const gap = distance(from, to)
  if (gap <= maxDistance) return to
  return add(from, scale(sub(to, from), maxDistance / gap))
}

function offsetEdges(
  points: ReadonlyArray<WallSourcePoint>,
  defaultThickness: number,
): OffsetEdge[] {
  // With Y growing down, a positive shoelace area means the outside is to the left of travel.
  const outwardSign = signedArea(points) > 0 ? 1 : -1

  return points.map((start, index) => {
    const end = points[(index + 1) % points.length]
    const direction = normalize(sub(end, start))
    const thickness = start.wallThickness ?? defaultThickness
    const offset = scale(
      { x: direction.y, y: -direction.x },
      outwardSign * thickness,
    )
    return {
      start: { x: start.x, y: start.y },
      end: { x: end.x, y: end.y },
      direction,
      thickness,
      offsetStart: add(start, offset),
      offsetEnd: add(end, offset),
    }
  })
}

/**
 * Wall polygons derived from a room's inner contour, one per edge.
 * Each edge is offset outward by its own thickness; neighbours meet at a mitre.
 * Works for either point order and for concave rooms.
 * Returns [] for fewer than 3 points or a contour without area. Self-intersecting contours are not supported.
 */
export function roomWalls(
  room: WallSource,
  defaultThickness: number,
): RoomWall[] {
  const { points } = room
  if (points.length < 3 || Math.abs(signedArea(points)) <= EPSILON) return []

  const edges = offsetEdges(points, defaultThickness)
  const count = edges.length
  const outerStarts: Point[] = []
  const outerEnds: Point[] = []

  // Resolve the outer corner at every vertex: it joins the previous edge's end to this edge's start.
  for (let index = 0; index < count; index++) {
    const previousIndex = (index + count - 1) % count
    const previous = edges[previousIndex]
    const current = edges[index]
    const vertex = current.start

    const corner = lineIntersection(
      previous.offsetStart,
      previous.direction,
      current.offsetStart,
      current.direction,
    )

    if (!corner) {
      // Straight-through vertex (or a zero-length edge): each side keeps its own offset.
      outerEnds[previousIndex] = previous.offsetEnd
      outerStarts[index] = current.offsetStart
    } else if (
      distance(vertex, corner) <=
      MITRE_LIMIT * Math.max(previous.thickness, current.thickness)
    ) {
      outerEnds[previousIndex] = corner
      outerStarts[index] = corner
    } else {
      // Too sharp: bevel.
      outerEnds[previousIndex] = moveTowards(
        previous.offsetEnd,
        corner,
        MITRE_LIMIT * previous.thickness,
      )
      outerStarts[index] = moveTowards(
        current.offsetStart,
        corner,
        MITRE_LIMIT * current.thickness,
      )
    }
  }

  return edges.map((edge, index) => ({
    pointId: points[index].id,
    thickness: edge.thickness,
    polygon: [
      edge.start,
      edge.end,
      cleanZero(outerEnds[index]),
      cleanZero(outerStarts[index]),
    ],
  }))
}

/** Outer boundary of a room's walls as one closed point list, in the room's point order. */
export function roomOuterOutline(
  room: WallSource,
  defaultThickness: number,
): Point[] {
  const walls = roomWalls(room, defaultThickness)
  const outline: Point[] = []

  const push = (point: Point) => {
    if (
      outline.length === 0 ||
      !pointsEqual(outline[outline.length - 1], point)
    ) {
      outline.push(point)
    }
  }

  walls.forEach((wall, index) => {
    const previous = walls[(index + walls.length - 1) % walls.length]
    push(previous.polygon[2])
    push(wall.polygon[3])
  })

  if (
    outline.length > 1 &&
    pointsEqual(outline[0], outline[outline.length - 1])
  )
    outline.pop()
  return outline
}
