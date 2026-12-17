// The tape measure: where its ends go when they are put by hand, and what a piece of furniture is
// measured to from the keyboard. Nothing of it is stored.
import { footprintOutline, footprintsOverlap } from '../geometry/items'
import { wallPolygon } from '../geometry/freeWall'
import { polygonEdges } from '../geometry/polygon'
import { closestPointOnSegment, segmentIntersection } from '../geometry/segment'
import {
  add,
  distance,
  normalize,
  roundPoint,
  scale,
  sub,
} from '../geometry/vec'
import { snapWallAngle, wallFaces } from './wallJoin'
import type { Segment } from '../geometry/segment'
import type { Point } from '../geometry/vec'
import type { PlanDocument } from './schema'

/** Closer than this a piece touches its neighbour: there is nothing to measure (mm). */
const TOUCHING = 5

export interface TapeTarget {
  /** A wall of a room, a free wall, a column, or another piece. */
  kind: 'wall' | 'partition' | 'structure' | 'item'
  /** The room's name for its wall, the piece's own name; empty for the rest. */
  name: string
  /** From the piece to the target, in plan millimetres. */
  a: Point
  b: Point
  distance: number
}

/** Every edge a tape can be held against: walls by their faces, furniture and columns by their outlines. */
function tapeEdges(plan: PlanDocument): Segment[] {
  return [
    ...wallFaces(plan),
    ...[...plan.items, ...plan.structures].flatMap((thing) =>
      polygonEdges(footprintOutline(thing)),
    ),
  ]
}

const closest = (points: ReadonlyArray<Point>, to: Point, reach: number) => {
  let best: { at: Point; gap: number } | null = null
  for (const at of points) {
    const gap = distance(at, to)
    if (gap <= reach && (best === null || gap < best.gap)) best = { at, gap }
  }
  return best?.at ?? null
}

/**
 * An end of the tape for a pointer position: a corner within `reach` millimetres, else the edge
 * there, else the point itself. With the other end already put (`start`), an edge is met square to
 * it when that is within three reaches of the pointer, so the tape gives the gap and not a slant;
 * in the open a tape that nearly runs straight does.
 */
export function tapeEndAt(
  plan: PlanDocument,
  start: Point | null,
  point: Point,
  reach: number,
): Point {
  const edges = tapeEdges(plan)
  const corner = closest(
    edges.flatMap((edge) => [edge.a, edge.b]),
    point,
    reach,
  )
  if (corner) return roundPoint(corner)
  const near = edges.filter(
    (edge) => distance(closestPointOnSegment(point, edge), point) <= reach,
  )
  const square =
    start &&
    closest(
      near
        .map((edge) => closestPointOnSegment(start, edge))
        .filter((foot) => distance(foot, start) > TOUCHING),
      point,
      reach * 3,
    )
  if (square) return roundPoint(square)
  const onEdge = closest(
    near.map((edge) => closestPointOnSegment(point, edge)),
    point,
    reach,
  )
  if (onEdge) return roundPoint(onEdge)
  return roundPoint(start ? snapWallAngle(start, point, reach) : point)
}

/** The shortest way between two sets of edges, held in the middle of where they face each other. */
function shortest(
  from: ReadonlyArray<Segment>,
  to: ReadonlyArray<Segment>,
): { a: Point; b: Point; distance: number } | null {
  const ways = from.flatMap((own) =>
    to.flatMap((other) => [
      ...[own.a, own.b].map((a) => ({ a, b: closestPointOnSegment(a, other) })),
      ...[other.a, other.b].map((b) => ({
        a: closestPointOnSegment(b, own),
        b,
      })),
    ]),
  )
  if (ways.length === 0) return null
  const gap = Math.min(...ways.map(({ a, b }) => distance(a, b)))
  // Two sides that face each other are equally far along their whole length: the tape goes in the
  // middle of it, not at the first corner.
  const equal = ways.filter(
    ({ a, b }) =>
      distance(a, b) - gap < 0.5 &&
      distance(
        normalize(sub(b, a)),
        normalize(
          sub(
            ways.find((way) => distance(way.a, way.b) === gap)?.b ?? b,
            ways.find((way) => distance(way.a, way.b) === gap)?.a ?? a,
          ),
        ),
      ) < 0.01,
  )
  const middle = (points: Point[]) =>
    scale(
      points.reduce((sum, point) => add(sum, point), { x: 0, y: 0 }),
      1 / points.length,
    )
  return {
    a: middle(equal.map(({ a }) => a)),
    b: middle(equal.map(({ b }) => b)),
    distance: gap,
  }
}

/** Whether a wall stands between the two ends (a wall an end lies on is not between them). */
function isWallBetween(faces: ReadonlyArray<Segment>, a: Point, b: Point) {
  const along = normalize(sub(b, a))
  const inside = { a: add(a, along), b: sub(b, along) }
  return faces.some((face) => segmentIntersection(inside, face) !== null)
}

/**
 * What a piece of furniture can be measured to, the nearest first: the walls around it, partitions,
 * columns and other pieces, each by the shortest gap. Left out: what it touches or overlaps, and
 * what is behind a wall.
 */
export function tapeTargets(plan: PlanDocument, itemId: string): TapeTarget[] {
  const item = plan.items.find((entry) => entry.id === itemId)
  if (!item) return []
  const own = polygonEdges(footprintOutline(item))
  const faces = wallFaces(plan)
  const candidates: Array<{
    kind: TapeTarget['kind']
    name: string
    edges: Segment[]
  }> = [
    ...plan.rooms.flatMap((room) =>
      polygonEdges(room.points).map((edge) => ({
        kind: 'wall' as const,
        name: room.name,
        edges: [edge],
      })),
    ),
    ...plan.walls.map((wall) => ({
      kind: 'partition' as const,
      name: '',
      edges: polygonEdges(wallPolygon(wall)),
    })),
    ...plan.structures.map((structure) => ({
      kind: 'structure' as const,
      name: '',
      edges: polygonEdges(footprintOutline(structure)),
    })),
    ...plan.items
      .filter((other) => other.id !== itemId && !footprintsOverlap(item, other))
      .map((other) => ({
        kind: 'item' as const,
        name: other.name,
        edges: polygonEdges(footprintOutline(other)),
      })),
  ]
  return candidates
    .flatMap(({ kind, name, edges }) => {
      const way = shortest(own, edges)
      if (!way || way.distance < TOUCHING) return []
      if (isWallBetween(faces, way.a, way.b)) return []
      return [{ kind, name, ...way }]
    })
    .sort((one, other) => one.distance - other.distance)
}
