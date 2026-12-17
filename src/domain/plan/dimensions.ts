// The sizes a person writes on a paper plan, worked out from the plan and never stored (variant
// 1A of `docs/superpowers/specs/2026-12-17-dimension-lines-and-pdf.md`): every side of a room,
// cut where its doors and windows are, partitions, and the flat as a whole.
// Where a line is drawn and how it looks is up to whoever draws it.
import { wallPolygon } from '../geometry/freeWall'
import { footprintOutline } from '../geometry/items'
import { boundingBox, polygonContainsPoint } from '../geometry/polygon'
import { dot, normalize, scale, sub } from '../geometry/vec'
import { roomWalls } from '../geometry/walls'
import { openingHostLine, openingsAlong } from './openings'
import type { BoundingBox } from '../geometry/polygon'
import type { Point } from '../geometry/vec'
import type { HostLine } from './openings'
import type { Opening, OpeningHost, PlanDocument, Wall } from './schema'

/** Shorter than this, mm, a stretch is nothing: a window that starts right at the corner. */
const SHORTEST_STRETCH = 5

/**
 * One line of sizes. `stops` are the places it is cut at, in whole millimetres from `start`,
 * the first 0 and the last `length`: the sizes are the differences between neighbours.
 */
export interface DimensionLine {
  start: Point
  end: Point
  length: number
  stops: number[]
  /** The doors, windows and passages it is cut at, in the order they come. */
  openingIds: string[]
  /** The side to write the sizes on: out of the room; for a partition the left of its line. */
  outward: Point
  /** How far the wall reaches on that side, mm. */
  thickness: number
}

/** A line of a room also names its side, by the id of the side's first corner. */
export interface RoomDimensionLine extends DimensionLine {
  pointId: string
}

/** A partition ending this near to a room's side, mm, stands against it. */
const MEETS = 20

/** Where the partitions of a room meet one of its sides: both faces of each, along the side. */
function partitionStops(line: HostLine, walls: ReadonlyArray<Wall>): number[] {
  return walls.flatMap((wall) => {
    const direction = normalize(sub(wall.b, wall.a))
    const slant = Math.abs(dot(direction, line.normal))
    // One that runs along the side has no place on it.
    if (slant < 0.5) return []
    return [wall.a, wall.b].flatMap((end) => {
      const offset = sub(end, line.start)
      const along = dot(offset, line.direction)
      const across = dot(offset, line.normal)
      const isAtSide =
        across >= line.bandFrom - MEETS && across <= line.bandTo + MEETS
      const half = wall.thickness / 2 / slant
      return isAtSide && along > 0 && along < line.length
        ? [along - half, along + half]
        : []
    })
  })
}

function dimensionLine(
  plan: PlanDocument,
  host: OpeningHost,
  line: HostLine,
  partitions: ReadonlyArray<Wall> = [],
): DimensionLine {
  const length = Math.round(line.length)
  const spans = openingsAlong(plan, host).filter(
    (span) => span.to > 0 && span.from < length,
  )
  const places = [
    ...spans.flatMap((span) => [span.from, span.to]),
    ...partitionStops(line, partitions),
  ]
    .map((place) => Math.round(place))
    .filter(
      (place) =>
        place >= SHORTEST_STRETCH && place <= length - SHORTEST_STRETCH,
    )
    .sort((a, b) => a - b)
  const stops = [0]
  for (const place of places)
    if (place - stops[stops.length - 1] >= SHORTEST_STRETCH) stops.push(place)
  stops.push(length)
  // The band of a room's wall lies on one side of the line, a partition's on both.
  const isLeft = line.bandTo > 0
  return {
    start: line.start,
    end: line.end,
    length,
    stops,
    openingIds: spans.map((span) => span.opening.id),
    outward: scale(line.normal, isLeft ? 1 : -1),
    thickness: isLeft ? line.bandTo : -line.bandFrom,
  }
}

/** The sides of a room, in the order it was drawn. Empty when there is no such room. */
export function roomDimensions(
  plan: PlanDocument,
  roomId: string,
): RoomDimensionLine[] {
  const room = plan.rooms.find((entry) => entry.id === roomId)
  if (!room) return []
  const partitions = wallsInRoom(plan, roomId)
  return roomWalls(room, plan.wallThickness).flatMap((wall) => {
    const host: OpeningHost = {
      kind: 'roomEdge',
      roomId,
      pointId: wall.pointId,
    }
    const line = openingHostLine(plan, host)
    return line && line.length >= 1
      ? [
          {
            pointId: wall.pointId,
            ...dimensionLine(plan, host, line, partitions),
          },
        ]
      : []
  })
}

/** A partition along its middle. Null when there is no such wall, or it has no length. */
export function wallDimensions(
  plan: PlanDocument,
  wallId: string,
): DimensionLine | null {
  const host: OpeningHost = { kind: 'wall', wallId }
  const line = openingHostLine(plan, host)
  return line ? dimensionLine(plan, host, line) : null
}

/** The partitions that stand in a room: the middle of the wall is inside it. */
export function wallsInRoom(plan: PlanDocument, roomId: string) {
  const room = plan.rooms.find((entry) => entry.id === roomId)
  if (!room) return []
  return plan.walls.filter((wall) =>
    polygonContainsPoint(room.points, {
      x: (wall.a.x + wall.b.x) / 2,
      y: (wall.a.y + wall.b.y) / 2,
    }),
  )
}

/** The box around what is built (walls and columns), over the outer faces. Null when nothing is. */
export function outerDimensions(plan: PlanDocument): BoundingBox | null {
  return boundingBox([
    ...plan.rooms.flatMap((room) => [
      ...room.points,
      ...roomWalls(room, plan.wallThickness).flatMap((wall) => wall.polygon),
    ]),
    ...plan.walls.flatMap(wallPolygon),
    ...plan.structures.flatMap(footprintOutline),
  ])
}

/**
 * The doors, windows and passages of a room, each once: side by side as the room is drawn, then
 * those of the partitions standing in it.
 */
export function roomOpenings(plan: PlanDocument, roomId: string): Opening[] {
  const ids = [
    ...roomDimensions(plan, roomId).flatMap((line) => line.openingIds),
    ...wallsInRoom(plan, roomId).flatMap(
      (wall) => wallDimensions(plan, wall.id)?.openingIds ?? [],
    ),
  ]
  const byId = new Map(plan.openings.map((opening) => [opening.id, opening]))
  return [...new Set(ids)].flatMap((id) => byId.get(id) ?? [])
}
