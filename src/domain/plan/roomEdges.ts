// Editing a room by its edges: moving one across itself, and finding the edges of other rooms
// that are the other face of the same wall. Rooms stay independent contours in the document;
// what they share is worked out here, from where they are.
import { isSimplePolygon, signedArea } from '../geometry/polygon'
import { lineIntersection } from '../geometry/segment'
import {
  add,
  cross,
  distance,
  dot,
  normalize,
  roundPoint,
  scale,
  sub,
} from '../geometry/vec'
import { createId } from './factory'
import type { Point } from '../geometry/vec'
import type { PlanDocument, Room, RoomPoint } from './schema'

/** Two directions closer than this (the sine of the angle between them) run the same way. */
const PARALLEL = 1e-3
/** Edges overlapping by less than this (millimetres) only meet at a corner. */
const MIN_OVERLAP = 1
/** Slack (millimetres) on the distance between two rooms that share a wall. */
const GAP_SLACK = 2
/** No side of a room may get shorter than this (millimetres). */
const MIN_SIDE = 10

export interface RoomEdgeRef {
  roomId: string
  /** The point the edge starts at. */
  pointId: string
}

/** Unit vector across an edge, pointing out of the room (Y grows down). */
function outwardNormal(points: ReadonlyArray<Point>, direction: Point): Point {
  const sign = signedArea(points) > 0 ? 1 : -1
  return { x: direction.y * sign + 0, y: -direction.x * sign + 0 }
}

/**
 * Moves one edge of a contour across itself by the part of `delta` that is square to it; with
 * `count` above 1, that many edges in a row that lie on one line, as the one wall they are.
 * The ends slide along the neighbouring edges, so every angle of the contour is kept. Where a
 * neighbouring edge runs the same way as the moved one (a corner in the middle of a straight
 * wall), the moved edge steps aside instead: a point made with `createPoint` is added there.
 * The moved edge keeps its start point. Coordinates are rounded to millimetres.
 * Null when the edge does not exist or has no length, or when it would be pushed past the end
 * of an edge it slides along.
 */
export function shiftEdge<T extends Point>(
  points: ReadonlyArray<T>,
  edgeIndex: number,
  delta: Point,
  createPoint: (at: Point, like: T) => T,
  count = 1,
): T[] | null {
  const total = points.length
  if (!Number.isInteger(edgeIndex) || edgeIndex < 0 || edgeIndex >= total)
    return null
  // The edges before and after the run must be other edges.
  if (count < 1 || count > total - 2) return null
  const endIndex = (edgeIndex + count) % total
  const start = points[edgeIndex]
  const end = points[endIndex]
  const direction = normalize(sub(end, start))
  if (direction.x === 0 && direction.y === 0) return null
  const normal = { x: direction.y, y: -direction.x }
  const shift = scale(normal, dot(delta, normal))
  const movedStart = add(start, shift)
  const movedEnd = add(end, shift)

  const previous = points[(edgeIndex + total - 1) % total]
  const next = points[(endIndex + 1) % total]
  /** Where the moved edge meets a neighbouring edge; null when the two run the same way. */
  const meet = (from: Point, to: Point): Point | null => {
    const along = normalize(sub(to, from))
    if (Math.abs(cross(along, direction)) < PARALLEL) return null
    return lineIntersection(from, along, movedStart, direction)
  }
  const startAt = meet(previous, start)
  const endAt = meet(end, next)
  // An end may slide along its neighbour, not off it: the neighbour would turn round.
  if (startAt && dot(sub(startAt, previous), sub(start, previous)) <= 0)
    return null
  if (endAt && dot(sub(next, endAt), sub(next, end)) <= 0) return null

  /** True for the corners strictly inside the run: they move with it as they are. */
  const isInside = (index: number) => {
    const step = (index - edgeIndex + total) % total
    return step > 0 && step < count
  }
  const result: T[] = []
  points.forEach((point, index) => {
    if (index === edgeIndex) {
      // A step: the old place stays a corner, of the wall before this one.
      if (!startAt) result.push(createPoint(roundPoint(start), previous))
      result.push({ ...point, ...roundPoint(startAt ?? movedStart) })
    } else if (index === endIndex) {
      if (endAt) result.push({ ...point, ...roundPoint(endAt) })
      else {
        result.push(
          createPoint(
            roundPoint(movedEnd),
            points[(endIndex + total - 1) % total],
          ),
        )
        result.push(point)
      }
    } else if (isInside(index)) {
      result.push({ ...point, ...roundPoint(add(point, shift)) })
    } else result.push(point)
  })
  return result
}

interface EdgeGeometry extends RoomEdgeRef {
  start: Point
  end: Point
  direction: Point
  outward: Point
  thickness: number
}

function edgesOf(plan: PlanDocument, room: Room): EdgeGeometry[] {
  return room.points.flatMap((start, index) => {
    const end = room.points[(index + 1) % room.points.length]
    const direction = normalize(sub(end, start))
    if (direction.x === 0 && direction.y === 0) return []
    return [
      {
        roomId: room.id,
        pointId: start.id,
        start,
        end,
        direction,
        outward: outwardNormal(room.points, direction),
        thickness: start.wallThickness ?? plan.wallThickness,
      },
    ]
  })
}

/** True when two edges of different rooms are the two faces of one wall. */
function areFacesOfOneWall(
  plan: PlanDocument,
  a: EdgeGeometry,
  b: EdgeGeometry,
): boolean {
  if (a.roomId === b.roomId) return false
  if (Math.abs(cross(a.direction, b.direction)) > PARALLEL) return false
  // Each lies on the outer side of the other, no further than a wall away.
  const gap = dot(sub(b.start, a.start), a.outward)
  const reach = Math.max(a.thickness, b.thickness, plan.wallThickness)
  if (gap < 0 || gap > reach + GAP_SLACK) return false
  if (dot(sub(a.start, b.start), b.outward) < 0) return false
  // And they run beside each other, not merely towards each other.
  const along = (point: Point) => dot(sub(point, a.start), a.direction)
  const from = Math.max(0, Math.min(along(b.start), along(b.end)))
  const to = Math.min(
    distance(a.start, a.end),
    Math.max(along(b.start), along(b.end)),
  )
  return to - from > MIN_OVERLAP
}

/** The edges of other rooms that share a wall with one edge, each with the stretch they share. */
export function facingEdges(
  plan: PlanDocument,
  roomId: string,
  pointId: string,
): RoomEdgeRef[] {
  const all = plan.rooms.flatMap((room) => edgesOf(plan, room))
  const edge = all.find(
    (entry) => entry.roomId === roomId && entry.pointId === pointId,
  )
  if (!edge) return []
  return all
    .filter((other) => areFacesOfOneWall(plan, edge, other))
    .map(({ roomId: otherRoom, pointId: otherPoint }) => ({
      roomId: otherRoom,
      pointId: otherPoint,
    }))
}

/**
 * An edge and every edge that moves with it: the other face of its wall, and on through every
 * room that stands along the same wall. The edge itself comes first.
 */
export function linkedEdges(
  plan: PlanDocument,
  roomId: string,
  pointId: string,
): RoomEdgeRef[] {
  const all = plan.rooms.flatMap((room) => edgesOf(plan, room))
  const first = all.find(
    (entry) => entry.roomId === roomId && entry.pointId === pointId,
  )
  if (!first) return []
  const linked = [first]
  // The list grows while it is walked: each edge found is checked for neighbours in turn.
  for (const edge of linked) {
    for (const other of all) {
      if (linked.includes(other)) continue
      if (areFacesOfOneWall(plan, edge, other)) linked.push(other)
    }
  }
  return linked.map(({ roomId: room, pointId: point }) => ({
    roomId: room,
    pointId: point,
  }))
}

/** True for a contour that can be a room: its sides do not cross and none is too short. */
function isSoundContour(points: ReadonlyArray<Point>): boolean {
  return (
    points.length >= 3 &&
    isSimplePolygon(points) &&
    points.every(
      (point, index) =>
        distance(point, points[(index + 1) % points.length]) >= MIN_SIDE,
    )
  )
}

/**
 * Moves a wall of a room across itself, together with the facing edges of the rooms on its
 * other side: one room grows, its neighbours shrink. Only the part of `delta` square to the
 * wall is used. Returns the same plan when nothing moves, and null when the edge does not exist
 * or a room would stop being a room (turned inside out, sides crossing, a side too short).
 * Openings are not touched here: fit them with `reconcileOpenings` afterwards.
 */
export function moveRoomEdge(
  plan: PlanDocument,
  roomId: string,
  pointId: string,
  delta: Point,
): PlanDocument | null {
  const linked = linkedEdges(plan, roomId, pointId)
  if (linked.length === 0) return null
  const room = plan.rooms.find((entry) => entry.id === roomId)
  const index = room?.points.findIndex((point) => point.id === pointId) ?? -1
  if (!room || index === -1) return null
  const start = room.points[index]
  const end = room.points[(index + 1) % room.points.length]
  const direction = normalize(sub(end, start))
  const normal = { x: direction.y, y: -direction.x }
  // Every linked edge is parallel to this one: they all move by the same vector.
  const shift = roundPoint(scale(normal, dot(delta, normal)))
  if (shift.x === 0 && shift.y === 0) return plan

  let rooms = plan.rooms
  for (const current of plan.rooms) {
    const mine = new Set(
      linked
        .filter((edge) => edge.roomId === current.id)
        .map((edge) => edge.pointId),
    )
    if (mine.size === 0) continue
    // Edges in a row are one wall with corners in it: they move as one, so no step appears
    // between them. A run starts at a linked edge whose previous edge is not linked.
    const total = current.points.length
    const isLinked = (at: number) =>
      mine.has(current.points[(at + total) % total].id)
    const runs = current.points.flatMap((point, at) => {
      if (!isLinked(at) || isLinked(at - 1)) return []
      let count = 1
      while (count < total && isLinked(at + count)) count += 1
      return [{ pointId: point.id, count }]
    })
    // Every edge of the room is linked: there is no end to slide.
    if (runs.length === 0) return null

    let points: RoomPoint[] = current.points
    for (const run of runs) {
      const edgeIndex: number = points.findIndex(
        (point) => point.id === run.pointId,
      )
      const shifted: RoomPoint[] | null =
        edgeIndex === -1
          ? null
          : shiftEdge(
              points,
              edgeIndex,
              shift,
              (at, like): RoomPoint => ({ ...like, ...at, id: createId() }),
              run.count,
            )
      if (!shifted) return null
      points = shifted
    }
    if (
      !isSoundContour(points) ||
      Math.sign(signedArea(points)) !== Math.sign(signedArea(current.points))
    )
      return null
    const moved = { ...current, points }
    rooms = rooms.map((entry) => (entry.id === current.id ? moved : entry))
  }
  return { ...plan, rooms }
}
