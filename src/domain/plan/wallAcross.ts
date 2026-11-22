// A free wall that is meant to divide a room often stops a little short of the room's walls,
// or is drawn into them. These functions say how far it is from reaching, and divide the room
// along it all the same.
import { polygonContainsPoint } from '../geometry/polygon'
import { add, distance, roundPoint, scale, sub } from '../geometry/vec'
import { createId } from './factory'
import { splitRoomByWall } from './roomSplit'
import type { Point } from '../geometry/vec'
import type { RoomSplit } from './roomSplit'
import type { PlanDocument } from './schema'

/** An end this close to the contour (millimetres) is on it. */
const ON_CONTOUR = 1.5
const PARALLEL = 1e-9

export interface WallReach {
  /** The room the middle of the wall is in. */
  roomId: string
  /** Where the wall's ends would be if it ran from one side of that room to the other. */
  a: Point
  b: Point
  /** How far each end of the wall is from there (millimetres): short of the side, or past it. */
  gapA: number
  gapB: number
  /** True when that end lies beyond the side of the room (in its wall, or outside), not short of it. */
  isPastA: boolean
  isPastB: boolean
}

/**
 * The free wall carried along its own line to the contour of the room its middle is in: the
 * first side of the room met on the way from the middle towards each end. Null for a wall
 * that is in no room.
 */
export function wallAcrossRoom(
  plan: PlanDocument,
  wallId: string,
): WallReach | null {
  const wall = plan.walls.find((entry) => entry.id === wallId)
  if (!wall) return null
  const middle = scale(add(wall.a, wall.b), 0.5)
  const along = sub(wall.b, wall.a)
  const room = plan.rooms.find((entry) =>
    polygonContainsPoint(entry.points, middle),
  )
  if (!room) return null

  // Every place the line of the wall crosses the contour, as a distance from the middle in
  // units of the wall's own length: negative towards `a`, positive towards `b`.
  let towardsA = -Infinity
  let towardsB = Infinity
  room.points.forEach((start, index) => {
    const end = room.points[(index + 1) % room.points.length]
    const edge = sub(end, start)
    const cross = along.x * edge.y - along.y * edge.x
    if (Math.abs(cross) < PARALLEL) return
    const offset = sub(start, middle)
    const onLine = (offset.x * edge.y - offset.y * edge.x) / cross
    const onEdge = (offset.x * along.y - offset.y * along.x) / cross
    if (onEdge < 0 || onEdge > 1) return
    if (onLine < 0) towardsA = Math.max(towardsA, onLine)
    else towardsB = Math.min(towardsB, onLine)
  })
  if (!Number.isFinite(towardsA) || !Number.isFinite(towardsB)) return null
  const a = roundPoint(add(middle, scale(along, towardsA)))
  const b = roundPoint(add(middle, scale(along, towardsB)))
  return {
    roomId: room.id,
    a,
    b,
    gapA: Math.round(distance(wall.a, a)),
    gapB: Math.round(distance(wall.b, b)),
    // The ends of the wall are half its length from the middle, each way.
    isPastA: towardsA > -0.5,
    isPastB: towardsB < 0.5,
  }
}

/** The plan with the wall's ends moved onto the sides of its room. */
function withWallAcross(
  plan: PlanDocument,
  wallId: string,
): PlanDocument | null {
  const reach = wallAcrossRoom(plan, wallId)
  if (!reach) return null
  return {
    ...plan,
    walls: plan.walls.map((wall) =>
      wall.id === wallId ? { ...wall, a: reach.a, b: reach.b } : wall,
    ),
  }
}

export type DivideCheck =
  /** The wall runs from wall to wall: the room can be divided along it as it is. */
  | { kind: 'ready' }
  /**
   * Carried to the sides of the room, it would divide it. `short` is how far an end stops
   * before its side, `past` how far an end lies beyond it (millimetres; the larger of the two
   * ends, 0 when neither does).
   */
  | { kind: 'extend'; short: number; past: number }
  | {
      kind: 'no'
      /**
       * `not-in-room`: the wall is not inside a room. `blocked`: a door or window is where the
       * wall would meet the room's wall, or a part would be too small to be a room.
       */
      reason: 'not-in-room' | 'blocked'
    }

/** Whether a free wall can make two rooms of the room it stands in, and what stands in the way. */
export function divideCheck(plan: PlanDocument, wallId: string): DivideCheck {
  const reach = wallAcrossRoom(plan, wallId)
  if (!reach) return { kind: 'no', reason: 'not-in-room' }
  const gap = Math.max(reach.gapA, reach.gapB)
  if (gap <= ON_CONTOUR)
    return splitRoomByWall(plan, wallId, '')
      ? { kind: 'ready' }
      : { kind: 'no', reason: 'blocked' }
  const across = withWallAcross(plan, wallId)
  if (!across || !splitRoomByWall(across, wallId, ''))
    return { kind: 'no', reason: 'blocked' }
  const ends = [
    { gap: reach.gapA, isPast: reach.isPastA },
    { gap: reach.gapB, isPast: reach.isPastB },
  ]
  const largest = (isPast: boolean) =>
    Math.max(
      0,
      ...ends.filter((end) => end.isPast === isPast).map((end) => end.gap),
    )
  return { kind: 'extend', short: largest(false), past: largest(true) }
}

/**
 * Divides the room a free wall stands in along that wall, first carrying the wall to the
 * sides of the room when it does not reach them. A part of the wall that runs on beyond the
 * room (through its wall, into the next room) stays a free wall of its own. Null when nothing
 * can be divided (see `divideCheck`).
 */
export function divideRoomAlongWall(
  plan: PlanDocument,
  wallId: string,
  newRoomName: string,
): RoomSplit | null {
  const direct = splitRoomByWall(plan, wallId, newRoomName)
  if (direct) return direct
  const wall = plan.walls.find((entry) => entry.id === wallId)
  const reach = wallAcrossRoom(plan, wallId)
  const across = withWallAcross(plan, wallId)
  const split = across && splitRoomByWall(across, wallId, newRoomName)
  if (!wall || !reach || !split) return null
  // What sticks out further than the room's own wall is thick is a wall somewhere else.
  const beyond = [
    { isPast: reach.isPastA, gap: reach.gapA, from: reach.a, to: wall.a },
    { isPast: reach.isPastB, gap: reach.gapB, from: reach.b, to: wall.b },
  ]
    .filter((end) => end.isPast && end.gap > plan.wallThickness + ON_CONTOUR)
    .map((end) => ({ ...wall, id: createId(), a: end.from, b: end.to }))
  return beyond.length === 0
    ? split
    : {
        ...split,
        plan: { ...split.plan, walls: [...split.plan.walls, ...beyond] },
      }
}
