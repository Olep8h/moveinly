// Where a walk starts, how one comes into a room from the room list, and which room a point is in
// (the walk in 3D, slice 1: docs/superpowers/specs/2026-12-05-walkthrough-design.md, Q1 and Q7).
import {
  boundingBox,
  polygonArea,
  polygonContainsPoint,
  polygonEdges,
} from '../geometry/polygon'
import { distanceToSegment } from '../geometry/segment'
import { add, distance, normalize, scale, sub } from '../geometry/vec'
import { openingHostLine, pointOnHost } from '../plan/openings'
import { itemsInRoom } from '../plan/roomItems'
import { isFreeAt, walkTowards } from './walk'
import type { Point } from '../geometry/vec'
import type { HostLine } from '../plan/openings'
import type { Opening, PlanDocument, Room } from '../plan/schema'
import type { WalkWorld } from './walk'

/** Where a person stands, in plan millimetres, and the unit vector they look along. */
export interface WalkPose {
  position: Point
  heading: Point
}

/** How far inside a room a person stands from the middle of the door they came through. */
const ENTRY_DEPTH = 600
/** How far past a wall band a point is looked at to tell which room is on that side. */
const PROBE = 100
const GRID = 100
/** How far a pose is moved on along its heading to find a place a person can stand. */
const MAX_NUDGE = 2000
const NUDGE_STEP = 100

/** The room whose inner contour holds the point; the one drawn last where rooms overlap. */
export function roomAtPoint(plan: PlanDocument, point: Point): Room | null {
  for (let i = plan.rooms.length - 1; i >= 0; i--)
    if (polygonContainsPoint(plan.rooms[i].points, point)) return plan.rooms[i]
  return null
}

/** A door or a passage with the line of its host, its middle, and the room on each side of it. */
interface Way {
  opening: Opening
  line: HostLine
  middle: Point
  /** +1: the side the host line's normal points to; -1: the other. */
  sides: Array<{ sign: 1 | -1; room: Room | null; depth: number }>
}

function waysOf(plan: PlanDocument): Way[] {
  return plan.openings.flatMap((opening): Way[] => {
    if (opening.type === 'window') return []
    const line = openingHostLine(plan, opening.host)
    if (!line) return []
    const middle = pointOnHost(line, opening.offset + opening.width / 2, 0)
    const sides = ([1, -1] as const).map((sign) => {
      // How far the wall band reaches on this side of the host line.
      const depth = Math.max(0, sign * line.bandFrom, sign * line.bandTo)
      const probe = add(middle, scale(line.normal, sign * (depth + PROBE)))
      return { sign, room: roomAtPoint(plan, probe), depth }
    })
    return [{ opening, line, middle, sides }]
  })
}

function poseThrough(way: Way, side: Way['sides'][number]): WalkPose {
  const heading = scale(way.line.normal, side.sign)
  return {
    position: add(way.middle, scale(heading, side.depth + ENTRY_DEPTH)),
    heading: { x: heading.x + 0, y: heading.y + 0 },
  }
}

/** The point of a room farthest from its walls (on a 100 mm grid), looking along its longest side. */
function innerPose(room: Room): WalkPose | null {
  const box = boundingBox(room.points)
  if (!box) return null
  const edges = polygonEdges(room.points)
  let best: Point | null = null
  let bestDistance = -1
  for (let x = box.minX + GRID / 2; x < box.maxX; x += GRID)
    for (let y = box.minY + GRID / 2; y < box.maxY; y += GRID) {
      const point = { x, y }
      if (!polygonContainsPoint(room.points, point)) continue
      const gap = Math.min(
        ...edges.map((edge) => distanceToSegment(point, edge)),
      )
      if (gap > bestDistance) {
        bestDistance = gap
        best = point
      }
    }
  if (!best) return null
  const longest = edges.reduce((a, b) =>
    distance(a.a, a.b) >= distance(b.a, b.b) ? a : b,
  )
  return { position: best, heading: normalize(sub(longest.b, longest.a)) }
}

/**
 * A place in `room` a person can stand at, near the pose: on along its heading (up to 2 m), else the
 * free point of the room nearest to it (100 mm grid); never in another room. None: the pose as it is
 * (the walker can walk out of what it stands in).
 */
function standable(
  plan: PlanDocument,
  world: WalkWorld,
  room: Room,
  pose: WalkPose,
): WalkPose {
  const canStand = (point: Point) =>
    roomAtPoint(plan, point)?.id === room.id && isFreeAt(world, point)
  for (let step = 0; step <= MAX_NUDGE; step += NUDGE_STEP) {
    const position = add(pose.position, scale(pose.heading, step))
    if (canStand(position)) return { ...pose, position }
  }
  const box = boundingBox(room.points)
  let best: Point | null = null
  if (box)
    for (let x = box.minX + GRID / 2; x < box.maxX; x += GRID)
      for (let y = box.minY + GRID / 2; y < box.maxY; y += GRID) {
        const point = { x, y }
        if (!canStand(point)) continue
        if (
          !best ||
          distance(point, pose.position) < distance(best, pose.position)
        )
          best = point
      }
  return best ? { ...pose, position: best } : pose
}

/** Furniture nearer than this is not what one turns to look at: the room beyond it is. */
const NEAR_FURNITURE = 1000

/**
 * Where a person standing at `from` in `room` looks to see the most of it (owner, 2026-12-05): at
 * the middle of the room's furniture when that is at least a metre away, else at the room's point
 * farthest away (the first of equal ones); `fallback` for a room with neither.
 */
export function viewHeading(
  plan: PlanDocument,
  room: Room,
  from: Point,
  fallback: Point,
): Point {
  const items = itemsInRoom(plan, room.id)
  if (items.length > 0) {
    const middle = {
      x: items.reduce((sum, item) => sum + item.x, 0) / items.length,
      y: items.reduce((sum, item) => sum + item.y, 0) / items.length,
    }
    if (distance(middle, from) >= NEAR_FURNITURE)
      return normalize(sub(middle, from))
  }
  let farthest: Point | null = null
  for (const point of room.points)
    if (!farthest || distance(point, from) > distance(farthest, from) + 1e-6)
      farthest = point
  return farthest && distance(farthest, from) > 0
    ? normalize(sub(farthest, from))
    : fallback
}

/** The pose turned to look at the most of its room. */
const lookingIn = (
  plan: PlanDocument,
  room: Room,
  pose: WalkPose,
): WalkPose => ({
  ...pose,
  heading: viewHeading(plan, room, pose.position, pose.heading),
})

/** How far from the wall one stands back to look across a room, millimetres past the body's radius. */
const STAND_BACK = 300

/**
 * A pose with no door to come in by (the room's inner point): it steps back, away from where it would
 * look, to the room's edge, and looks across the room from there (owner, 2026-12-05: the start in
 * the middle of test1 had a sofa right before the eyes). Stays as it is when stepping back leaves the room.
 */
function fromTheEdge(
  plan: PlanDocument,
  world: WalkWorld,
  room: Room,
  pose: WalkPose,
): WalkPose {
  const heading = viewHeading(plan, room, pose.position, pose.heading)
  const { end } = walkTowards(
    world,
    pose.position,
    add(pose.position, scale(heading, -20_000)),
  )
  const stepIn = add(end, scale(heading, STAND_BACK))
  const position =
    roomAtPoint(plan, stepIn)?.id === room.id && isFreeAt(world, stepIn)
      ? stepIn
      : end
  if (roomAtPoint(plan, position)?.id !== room.id)
    return lookingIn(plan, room, pose)
  return lookingIn(plan, room, { position, heading })
}

const isIndoor = (room: Room) => room.kind === 'room'

/**
 * Where a walk starts: inside the flat's entrance, looking in. The entrance is a door or passage in a
 * wall of an indoor room with no room behind it (so not a balcony's door); of those, the one in the
 * smallest room, then the widest, then the first by id. Without one: the middle of the largest indoor
 * room. Null when there is no indoor room.
 */
export function walkStart(
  plan: PlanDocument,
  world: WalkWorld,
): WalkPose | null {
  const entrances = waysOf(plan).flatMap((way) => {
    if (way.opening.host.kind !== 'roomEdge') return []
    const hostId = way.opening.host.roomId
    const inside = way.sides.find((side) => side.room?.id === hostId)
    const outside = way.sides.find((side) => side !== inside)
    if (!inside?.room || !isIndoor(inside.room) || outside?.room) return []
    return [{ way, side: inside, area: polygonArea(inside.room.points) }]
  })
  entrances.sort(
    (a, b) =>
      a.area - b.area ||
      b.way.opening.width - a.way.opening.width ||
      a.way.opening.id.localeCompare(b.way.opening.id),
  )
  if (entrances.length > 0) {
    const { way, side } = entrances[0]
    if (side.room)
      return lookingIn(
        plan,
        side.room,
        standable(plan, world, side.room, poseThrough(way, side)),
      )
  }

  const largest = plan.rooms
    .filter(isIndoor)
    .sort((a, b) => polygonArea(b.points) - polygonArea(a.points))
    .at(0)
  const pose = largest ? innerPose(largest) : null
  return pose && largest
    ? fromTheEdge(plan, world, largest, standable(plan, world, largest, pose))
    : null
}

/**
 * How one comes into a room from the room list: through its door nearest `near` (one it shares with
 * another room first, then one to outside), a step inside and looking in; a room without doors, at
 * its inner point. Null for a room that is not on the plan.
 */
export function roomEntry(
  plan: PlanDocument,
  world: WalkWorld,
  roomId: string,
  near: Point,
): WalkPose | null {
  const room = plan.rooms.find((candidate) => candidate.id === roomId)
  if (!room) return null
  const doors = waysOf(plan).flatMap((way) => {
    const inside = way.sides.find((side) => side.room?.id === roomId)
    if (!inside) return []
    const isShared = way.sides.some((side) => side !== inside && side.room)
    return [{ way, side: inside, isShared }]
  })
  doors.sort(
    (a, b) =>
      Number(b.isShared) - Number(a.isShared) ||
      distance(a.way.middle, near) - distance(b.way.middle, near),
  )
  if (doors.length > 0)
    return lookingIn(
      plan,
      room,
      standable(plan, world, room, poseThrough(doors[0].way, doors[0].side)),
    )
  const pose = innerPose(room)
  return pose
    ? fromTheEdge(plan, world, room, standable(plan, world, room, pose))
    : null
}
