import { DEFAULT_PARTITION_THICKNESS } from '../geometry/freeWall'
import { roundPoint } from '../geometry/vec'
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_CEILING_HEIGHT,
  DEFAULT_WALL_THICKNESS,
} from './schema'
import type { Point } from '../geometry/vec'
import type { PlanDocument, Room, Wall } from './schema'

export function createId(): string {
  return crypto.randomUUID()
}

export function createEmptyPlan(): PlanDocument {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    units: 'mm',
    ceilingHeight: DEFAULT_CEILING_HEIGHT,
    wallThickness: DEFAULT_WALL_THICKNESS,
    rooms: [],
    walls: [],
    openings: [],
    items: [],
  }
}

/** A room from an inner contour. Coordinates are rounded to integer millimetres. */
export function createPolygonRoom(input: {
  points: ReadonlyArray<Point>
  name?: string
}): Room {
  return {
    id: createId(),
    name: input.name ?? '',
    points: input.points.map((point) => ({
      id: createId(),
      ...roundPoint(point),
    })),
  }
}

/** A rectangular room; (x, y) is its top-left inner corner, width runs along X, depth along Y. */
export function createRectRoom(input: {
  x: number
  y: number
  width: number
  depth: number
  name?: string
}): Room {
  const { x, y, width, depth, name } = input
  return createPolygonRoom({
    name,
    points: [
      { x, y },
      { x: x + width, y },
      { x: x + width, y: y + depth },
      { x, y: y + depth },
    ],
  })
}

/** A free wall or partition from the two ends of its centre line, rounded to integer millimetres. */
export function createWall(input: {
  a: Point
  b: Point
  thickness?: number
}): Wall {
  return {
    id: createId(),
    a: roundPoint(input.a),
    b: roundPoint(input.b),
    thickness: input.thickness ?? DEFAULT_PARTITION_THICKNESS,
  }
}
