import { DEFAULT_PARTITION_THICKNESS } from '../geometry/freeWall'
import { normalizeRotation } from '../geometry/items'
import { roundPoint } from '../geometry/vec'
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_CEILING_HEIGHT,
  DEFAULT_WALL_THICKNESS,
} from './schema'
import type { Point } from '../geometry/vec'
import type {
  Item,
  ItemShape,
  PlanDocument,
  Room,
  RoomKind,
  Structure,
  Wall,
} from './schema'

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
    structures: [],
    openings: [],
    items: [],
    products: [],
  }
}

/** A room from an inner contour. Coordinates are rounded to integer millimetres. */
export function createPolygonRoom(input: {
  points: ReadonlyArray<Point>
  name?: string
  kind?: RoomKind
}): Room {
  return {
    id: createId(),
    name: input.name ?? '',
    kind: input.kind ?? 'room',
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

/** A furniture item standing on the floor, from the centre of its footprint and its sizes in millimetres. */
export function createItem(input: {
  kind: string
  name: string
  x: number
  y: number
  width: number
  depth: number
  height: number
  color: string
  rotation?: number
  elevation?: number
  shape?: ItemShape
  clearanceUnder?: number
  seatHeight?: number
}): Item {
  return {
    id: createId(),
    name: input.name,
    kind: input.kind,
    ...roundPoint(input),
    rotation: normalizeRotation(input.rotation ?? 0),
    width: input.width,
    depth: input.depth,
    height: input.height,
    elevation: input.elevation ?? 0,
    color: input.color,
    shape: input.shape ?? { kind: 'rect' },
    ...(input.clearanceUnder ? { clearanceUnder: input.clearanceUnder } : {}),
    ...(input.seatHeight ? { seatHeight: input.seatHeight } : {}),
  }
}

/** A column from the centre of its footprint and its sizes in millimetres; square-cornered unless told otherwise. */
export function createStructure(input: {
  x: number
  y: number
  width: number
  depth: number
  rotation?: number
  shape?: Structure['shape']
}): Structure {
  return {
    id: createId(),
    kind: 'column',
    shape: input.shape ?? { kind: 'rect' },
    ...roundPoint(input),
    rotation: normalizeRotation(input.rotation ?? 0),
    width: input.width,
    depth: input.depth,
  }
}
