// Dividing a room with a wall that runs from one of its walls to another, and the reverse:
// joining two rooms by taking away the wall they share.
import {
  polygonArea,
  polygonContainsPoint,
  isSimplePolygon,
  signedArea,
} from '../geometry/polygon'
import { closestPointOnSegment } from '../geometry/segment'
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
import { openingHostLine, pointOnHost } from './openings'
import { facingEdges, shiftEdge } from './roomEdges'
import type { Point } from '../geometry/vec'
import type {
  Opening,
  OpeningHost,
  PlanDocument,
  Room,
  RoomPoint,
} from './schema'

/** A wall end this close (millimetres) to the contour of a room is on it: coordinates are whole millimetres. */
const ON_CONTOUR = 1.5
/** Two points closer than this are one corner. */
const SAME_POINT = 1.5
const PARALLEL = 1e-3

/** What a point says about the edge that starts at it. */
type EdgeTraits = Pick<RoomPoint, 'wallThickness' | 'boundary'>

function traitsOf(point: RoomPoint): EdgeTraits {
  return {
    ...(point.wallThickness === undefined
      ? {}
      : { wallThickness: point.wallThickness }),
    ...(point.boundary === undefined ? {} : { boundary: point.boundary }),
  }
}

function newPoint(at: Point, traits: EdgeTraits): RoomPoint {
  return { id: createId(), ...roundPoint(at), ...traits }
}

/** Drops a corner that sits on the one before it; the later one stays, with the edge that leaves it. */
function withoutDoubles(points: ReadonlyArray<RoomPoint>): RoomPoint[] {
  return points.filter(
    (point, index) =>
      distance(point, points[(index + 1) % points.length]) >= SAME_POINT,
  )
}

/** The edges of a room that can hold a door or window. */
function wallHosts(room: Room): OpeningHost[] {
  return room.points
    .filter((point) => (point.boundary ?? 'wall') === 'wall')
    .map((point) => ({ kind: 'roomEdge', roomId: room.id, pointId: point.id }))
}

/**
 * Puts an opening on one of `hosts` of the plan `after`, at the place it has on the plan
 * `before`. `reach` is how far (millimetres) the new host line may be from the old one.
 * A door keeps the side it opens to and where its hinges are. Null when no host is there.
 */
function rehosted(
  before: PlanDocument,
  opening: Opening,
  after: PlanDocument,
  hosts: ReadonlyArray<OpeningHost>,
  reach: number,
): Opening | null {
  const old = openingHostLine(before, opening.host)
  if (!old) return null
  const near = pointOnHost(old, opening.offset, 0)
  const far = pointOnHost(old, opening.offset + opening.width, 0)
  let best: {
    host: OpeningHost
    from: number
    gap: number
    isReversed: boolean
    length: number
  } | null = null
  for (const host of hosts) {
    const line = openingHostLine(after, host)
    if (!line || Math.abs(cross(line.direction, old.direction)) > PARALLEL)
      continue
    const gap = Math.abs(dot(sub(near, line.start), line.normal))
    if (gap > reach) continue
    const from = Math.min(
      dot(sub(near, line.start), line.direction),
      dot(sub(far, line.start), line.direction),
    )
    if (from < -1 || from + opening.width > line.length + 1) continue
    if (best === null || gap < best.gap)
      best = {
        host,
        from,
        gap,
        isReversed: dot(line.direction, old.direction) < 0,
        length: line.length,
      }
  }
  if (!best) return null
  const offset = Math.max(
    0,
    Math.min(Math.round(best.from), Math.floor(best.length - opening.width)),
  )
  const moved = { ...opening, host: best.host, offset }
  // Seen from a host running the other way, start and end swap, and so do left and right.
  return moved.type === 'door' && best.isReversed
    ? {
        ...moved,
        hinge: moved.hinge === 'start' ? 'end' : 'start',
        swing: moved.swing === 'left' ? 'right' : 'left',
      }
    : moved
}

/** The edge of a contour a point lies on, as the index of its start; -1 when it is on none. */
function edgeUnder(points: ReadonlyArray<Point>, point: Point): number {
  let best = -1
  let bestGap = ON_CONTOUR
  points.forEach((start, index) => {
    const end = points[(index + 1) % points.length]
    const gap = distance(
      closestPointOnSegment(point, { a: start, b: end }),
      point,
    )
    if (gap < bestGap) {
      best = index
      bestGap = gap
    }
  })
  return best
}

export interface RoomSplit {
  plan: PlanDocument
  /** The larger part: it keeps the id and the name of the room. */
  keptRoomId: string
  newRoomId: string
}

/**
 * Divides a room along a free wall whose two ends lie on its contour: the room and the wall are
 * replaced by two rooms, each ending half the wall's thickness short of its centre line, so
 * that the wall becomes the wall they share. Doors and windows stay where they are; those in
 * the free wall move to the face of the larger room. Furniture is not touched.
 * Null when the wall does not cross a room from wall to wall, or a door or window is in the way
 * where it meets a wall.
 */
export function splitRoomByWall(
  plan: PlanDocument,
  wallId: string,
  newRoomName: string,
): RoomSplit | null {
  const wall = plan.walls.find((entry) => entry.id === wallId)
  if (!wall) return null
  const middle = scale(add(wall.a, wall.b), 0.5)
  for (const room of plan.rooms) {
    const { points } = room
    const fromIndex = edgeUnder(points, wall.a)
    const toIndex = edgeUnder(points, wall.b)
    if (fromIndex === -1 || toIndex === -1) continue
    if (!polygonContainsPoint(points, middle)) continue

    // One part runs from the wall's first end round to its second, the other from the second
    // round to the first. Each starts on the edge the end lies on and closes along the wall.
    const part = (
      startAt: Point,
      startIndex: number,
      endAt: Point,
      endIndex: number,
    ) => {
      const ring: RoomPoint[] = [
        newPoint(startAt, traitsOf(points[startIndex])),
      ]
      for (
        let index = (startIndex + 1) % points.length;
        ;
        index = (index + 1) % points.length
      ) {
        ring.push(points[index])
        if (index === endIndex) break
      }
      // The edge back along the wall: as thick as the wall was.
      ring.push(newPoint(endAt, { wallThickness: wall.thickness }))
      return ring
    }
    // Both ends on one edge: a wall along a wall divides nothing.
    if (fromIndex === toIndex) continue
    const built = [
      part(wall.a, fromIndex, wall.b, toIndex),
      part(wall.b, toIndex, wall.a, fromIndex),
    ].map((ring) => {
      // The cut is the edge from the last point to the first: find it again after the doubles go.
      const clean = withoutDoubles(ring)
      const cutIndex = clean.indexOf(ring[ring.length - 1])
      if (cutIndex === -1 || clean.length < 3) return null
      const start = clean[cutIndex]
      const end = clean[(cutIndex + 1) % clean.length]
      const direction = normalize(sub(end, start))
      // Into the part: away from the outer side of the cut.
      const sign = signedArea(clean) > 0 ? 1 : -1
      const inward = { x: -direction.y * sign, y: direction.x * sign }
      const shifted = shiftEdge(
        clean,
        cutIndex,
        scale(inward, wall.thickness / 2),
        (at, like) => newPoint(at, traitsOf(like)),
      )
      return shifted && shifted.length >= 3 && isSimplePolygon(shifted)
        ? shifted
        : null
    })
    const [first, second] = built
    if (!first || !second) continue

    // The larger part stays the room it was.
    const isFirstKept = polygonArea(first) >= polygonArea(second)
    const kept: Room = { ...room, points: isFirstKept ? first : second }
    const added: Room = {
      ...room,
      id: createId(),
      name: newRoomName,
      points: isFirstKept ? second : first,
    }
    const after: PlanDocument = {
      ...plan,
      rooms: plan.rooms.flatMap((entry) =>
        entry === room ? [kept, added] : [entry],
      ),
      walls: plan.walls.filter((entry) => entry !== wall),
    }

    const hosts = [...wallHosts(kept), ...wallHosts(added)]
    const openings: Opening[] = []
    let isBlocked = false
    for (const opening of plan.openings) {
      const { host } = opening
      const isOnWall = host.kind === 'wall' && host.wallId === wall.id
      const isOnRoom = host.kind === 'roomEdge' && host.roomId === room.id
      if (!isOnWall && !isOnRoom) {
        openings.push(opening)
        continue
      }
      const moved = rehosted(
        plan,
        opening,
        after,
        hosts,
        isOnWall ? wall.thickness / 2 + 2 : 2,
      )
      if (!moved) {
        isBlocked = true
        break
      }
      openings.push(moved)
    }
    if (isBlocked) continue
    return {
      plan: { ...after, openings },
      keptRoomId: kept.id,
      newRoomId: added.id,
    }
  }
  return null
}

export interface MergeCandidate {
  /** The edge of the room that faces the neighbour. */
  pointId: string
  /** The neighbour on the other side of that wall, and its facing edge. */
  roomId: string
  otherPointId: string
}

/** The rooms that share a wall with a room, one entry per neighbour. */
export function mergeableNeighbours(
  plan: PlanDocument,
  roomId: string,
): MergeCandidate[] {
  const room = plan.rooms.find((entry) => entry.id === roomId)
  if (!room) return []
  const candidates: MergeCandidate[] = []
  for (const point of room.points) {
    for (const facing of facingEdges(plan, roomId, point.id)) {
      if (candidates.some((entry) => entry.roomId === facing.roomId)) continue
      candidates.push({
        pointId: point.id,
        roomId: facing.roomId,
        otherPointId: facing.pointId,
      })
    }
  }
  return candidates
}

/** The ring of a room as a list that starts right after one edge and ends at that edge's start. */
function ringAfterEdge(
  points: ReadonlyArray<RoomPoint>,
  edgeIndex: number,
): RoomPoint[] {
  return points.map((_, step) => points[(edgeIndex + 1 + step) % points.length])
}

/**
 * Joins a room with the neighbour on the other side of one of its walls: the wall between them
 * goes, where the two rooms face each other. The room keeps its id and name; doors and windows
 * of both stay, except those in the wall that goes. `otherRoomId` picks the neighbour when the
 * wall faces more than one.
 * Null when that wall has no neighbour, or the result would not be a room.
 */
export function mergeRooms(
  plan: PlanDocument,
  roomId: string,
  pointId: string,
  otherRoomId?: string,
): { plan: PlanDocument; roomId: string } | null {
  const room = plan.rooms.find((entry) => entry.id === roomId)
  const facing = facingEdges(plan, roomId, pointId).find(
    (edge) => otherRoomId === undefined || edge.roomId === otherRoomId,
  )
  const other = plan.rooms.find((entry) => entry.id === facing?.roomId)
  if (!room || !facing || !other) return null
  const edgeIndex = room.points.findIndex((point) => point.id === pointId)
  const otherIndex = other.points.findIndex(
    (point) => point.id === facing.pointId,
  )
  if (edgeIndex === -1 || otherIndex === -1) return null

  // This room's edge runs from `start` to `end`; the neighbour's runs back, from beside `end`
  // to beside `start`.
  const start = room.points[edgeIndex]
  const end = room.points[(edgeIndex + 1) % room.points.length]
  const otherStart = other.points[otherIndex]
  const otherEnd = other.points[(otherIndex + 1) % other.points.length]
  const direction = normalize(sub(end, start))
  const along = (point: Point) => dot(sub(point, start), direction)
  const length = distance(start, end)
  // The stretch where the two rooms face each other, measured along this room's edge.
  const from = Math.max(0, Math.min(along(otherStart), along(otherEnd)))
  const to = Math.min(length, Math.max(along(otherStart), along(otherEnd)))
  if (to - from < 1) return null
  const onEdge = (at: number) => add(start, scale(direction, at))
  /** The place on the neighbour's edge line opposite a place on this room's edge. */
  const opposite = (at: number) =>
    add(
      onEdge(at),
      scale(
        { x: -direction.y, y: direction.x },
        cross(direction, sub(otherStart, start)),
      ),
    )

  const plain: EdgeTraits = {}
  const bridge: RoomPoint[] = [
    // Along this room's wall up to the opening, across the wall, along the neighbour's wall.
    newPoint(onEdge(from), plain),
    newPoint(opposite(from), traitsOf(otherStart)),
  ]
  const back: RoomPoint[] = [
    newPoint(opposite(to), plain),
    newPoint(onEdge(to), traitsOf(start)),
  ]
  const ring = [
    ...ringAfterEdge(room.points, edgeIndex),
    ...bridge,
    ...ringAfterEdge(other.points, otherIndex),
    ...back,
  ]
  // Only the corners made or touched by the join are tidied; the user's own corners stay.
  const touched = new Set<RoomPoint>([
    ...bridge,
    ...back,
    start,
    end,
    otherStart,
    otherEnd,
  ])
  let points = withoutDoubles(ring)
  for (let changed = true; changed;) {
    changed = false
    for (let index = 0; index < points.length; index++) {
      const point = points[index]
      if (!touched.has(point)) continue
      const before = points[(index + points.length - 1) % points.length]
      const after = points[(index + 1) % points.length]
      const into = normalize(sub(point, before))
      const out = normalize(sub(after, point))
      // A corner in the middle of a straight wall is no corner.
      if (Math.abs(cross(into, out)) < PARALLEL && dot(into, out) > 0) {
        points = points.filter((entry) => entry !== point)
        changed = true
        break
      }
    }
  }
  if (points.length < 3 || !isSimplePolygon(points)) return null

  const merged: Room = { ...room, points }
  const after: PlanDocument = {
    ...plan,
    rooms: plan.rooms.flatMap((entry) =>
      entry === room ? [merged] : entry === other ? [] : [entry],
    ),
  }
  const hosts = wallHosts(merged)
  const openings: Opening[] = []
  for (const opening of plan.openings) {
    const { host } = opening
    if (
      host.kind !== 'roomEdge' ||
      (host.roomId !== room.id && host.roomId !== other.id)
    ) {
      openings.push(opening)
      continue
    }
    const moved = rehosted(plan, opening, after, hosts, 2)
    const isInSharedWall =
      (host.roomId === room.id && host.pointId === pointId) ||
      (host.roomId === other.id && host.pointId === facing.pointId)
    if (moved) openings.push(moved)
    // An opening in the wall that goes, goes with it; any other must have found its place.
    else if (!isInSharedWall) return null
  }
  return { plan: { ...after, openings }, roomId: merged.id }
}
