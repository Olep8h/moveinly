import { signedArea } from './polygon'
import { lineIntersection } from './segment'
import {
  EPSILON,
  add,
  distance,
  dot,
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

/** Nominal thickness of a railing (the barrier of a balcony or terrace), unless the edge sets its own. */
export const RAILING_THICKNESS = 50

/** What stands on a room edge; structurally compatible with `EdgeBoundary` from the plan schema. */
export type WallBoundary = 'wall' | 'railing' | 'none'

/** A room contour point, structurally compatible with `RoomPoint` from the plan schema. */
export interface WallSourcePoint extends Point {
  id: string
  /** Thickness of the wall on the edge that starts at this point. */
  wallThickness?: number
  /** What stands on that edge; a wall when absent. */
  boundary?: WallBoundary
}

export interface RoomWall {
  /** Id of the start point of the room edge this wall belongs to. */
  pointId: string
  /** 0 for an open edge. */
  thickness: number
  boundary: WallBoundary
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
  boundary: WallBoundary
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

/**
 * Resolves the outer corner where two consecutive edges meet.
 * Returns the outer end of the previous edge and the outer start of the current one.
 */
function resolveJoin(
  previous: OffsetEdge,
  current: OffsetEdge,
): [Point, Point] {
  const step: [Point, Point] = [previous.offsetEnd, current.offsetStart]

  const corner = lineIntersection(
    previous.offsetStart,
    previous.direction,
    current.offsetStart,
    current.direction,
  )
  // Straight-through vertex: each side keeps its own offset.
  if (!corner) return step
  // A wall and a railing do not blend into each other: each ends square at the corner.
  if (
    previous.boundary !== current.boundary &&
    previous.thickness > 0 &&
    current.thickness > 0
  )
    return step

  const reach = distance(current.start, corner)
  if (reach <= MITRE_LIMIT * Math.max(previous.thickness, current.thickness)) {
    return [corner, corner]
  }

  // The mitre is too long. On a shallow turn that only happens when the thickness changes
  // at a nearly straight vertex, which is a step, not a spike.
  if (dot(previous.direction, current.direction) >= 0) return step

  // A sharp corner: bevel it.
  return [
    moveTowards(previous.offsetEnd, corner, MITRE_LIMIT * previous.thickness),
    moveTowards(current.offsetStart, corner, MITRE_LIMIT * current.thickness),
  ]
}

/** How thick the band on an edge is: nothing on an open edge, thin for a railing, the wall otherwise. */
function edgeThickness(
  start: WallSourcePoint,
  defaultThickness: number,
): number {
  if (start.boundary === 'none') return 0
  if (start.boundary === 'railing')
    return start.wallThickness ?? RAILING_THICKNESS
  return start.wallThickness ?? defaultThickness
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
    const thickness = edgeThickness(start, defaultThickness)
    const offset = scale(
      { x: direction.y, y: -direction.x },
      outwardSign * thickness,
    )
    return {
      start: { x: start.x, y: start.y },
      end: { x: end.x, y: end.y },
      direction,
      thickness,
      boundary: start.boundary ?? 'wall',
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

  // Zero-length edges (a repeated point) have no direction, so corners are resolved
  // between the edges that do.
  const solid = edges.flatMap((edge, index) =>
    distance(edge.start, edge.end) > EPSILON ? [index] : [],
  )

  solid.forEach((index, position) => {
    const previousIndex = solid[(position + solid.length - 1) % solid.length]
    const [previousEnd, currentStart] = resolveJoin(
      edges[previousIndex],
      edges[index],
    )
    outerEnds[previousIndex] = previousEnd
    outerStarts[index] = currentStart

    // Zero-length edges in between collapse onto the join.
    for (
      let skipped = (previousIndex + 1) % count;
      skipped !== index;
      skipped = (skipped + 1) % count
    ) {
      outerStarts[skipped] = previousEnd
      outerEnds[skipped] = currentStart
    }
  })

  return edges.map((edge, index) => ({
    pointId: points[index].id,
    thickness: edge.thickness,
    boundary: points[index].boundary ?? 'wall',
    // An open edge has no band: its neighbours end flush with it, and it takes no corner of theirs.
    polygon:
      edge.thickness === 0
        ? [edge.start, edge.end, edge.end, edge.start]
        : [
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
