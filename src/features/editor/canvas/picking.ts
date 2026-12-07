// What is under a point of the plan, and what can be done with it: the questions every press,
// click and key on the canvas starts with. Plain functions over the editor's state.
import {
  boundingBox,
  findOpeningAt,
  distanceToSegment,
  findWallAt,
  footprintContainsPoint,
  itemPolygon,
  openingHostLine,
  pointOnHost,
  polygonCentroid,
  polygonContainsPoint,
  roomWalls,
  stackOf,
  vec,
  visibleUnderlayBounds,
} from '#/domain'
import { findRoomAt, itemsInDrawOrder } from './roomView'
import type { Point } from '#/domain'
import type { EditorState, Selection } from '../state/editorStore'

/** A press this close to a thin shape (a free wall) still picks it. */
const PICK_TOLERANCE_PX = 4

export function midpointOf(a: Point, b: Point): Point {
  return vec.scale(vec.add(a, b), 0.5)
}

/** True when a press at this plan point should drag the plan image (the part of it that is shown). */
export function isOnMovableUnderlay(state: EditorState, point: Point): boolean {
  const { underlay } = state.plan
  if (!underlay || underlay.locked || !state.underlayImage) return false
  const bounds = visibleUnderlayBounds(underlay, state.underlayImage)
  return (
    point.x >= bounds.x &&
    point.x <= bounds.x + bounds.width &&
    point.y >= bounds.y &&
    point.y <= bounds.y + bounds.height
  )
}

/**
 * What a move gesture needs to know about the selected thing: its points (the first one is the anchor
 * the gesture tracks), what to leave out of snapping, and how to move it.
 */
export function movableOf(state: EditorState, target: Selection) {
  if (target.kind === 'item') {
    const item = state.plan.items.find((entry) => entry.id === target.id)
    return item
      ? {
          // The corners, so that an edge of the item lines up with a wall or the grid.
          points: itemPolygon(item) as ReadonlyArray<Point>,
          // Not against what stands on it either: that moves with it, and snapping to it
          // would pull the item back and forth.
          exclude: { excludeItemIds: stackOf(state.plan, item.id) },
          move: (delta: Point) => state.moveItem(item.id, delta),
        }
      : null
  }
  if (target.kind === 'structure') {
    const structure = state.plan.structures.find(
      (entry) => entry.id === target.id,
    )
    return structure
      ? {
          points: itemPolygon(structure) as ReadonlyArray<Point>,
          exclude: { excludeStructureId: structure.id },
          move: (delta: Point) => state.moveStructure(structure.id, delta),
        }
      : null
  }
  if (target.kind === 'room') {
    const room = state.plan.rooms.find((entry) => entry.id === target.id)
    return room
      ? {
          points: room.points as ReadonlyArray<Point>,
          exclude: { excludeRoomId: room.id },
          move: (delta: Point) => state.moveRoom(room.id, delta),
        }
      : null
  }
  // Doors and windows only move along walls (see the `moveOpening` gesture).
  if (target.kind !== 'wall') return null
  const wall = state.plan.walls.find((entry) => entry.id === target.id)
  return wall
    ? {
        points: [wall.a, wall.b] as ReadonlyArray<Point>,
        exclude: { excludeWallId: wall.id },
        move: (delta: Point) => state.moveWall(wall.id, delta),
      }
    : null
}

/**
 * Everything under a plan point, from the top down. Furniture lies on top of everything,
 * then columns, doors and windows, free walls, and rooms at the bottom.
 */
export function pickAllAt(state: EditorState, point: Point): Selection[] {
  const { plan } = state
  const reach = PICK_TOLERANCE_PX / state.viewport.scale
  const under = <T extends { id: string }>(
    entries: ReadonlyArray<T>,
    contains: (entry: T) => boolean,
    kind: Selection['kind'],
  ): Selection[] =>
    [...entries]
      .reverse()
      .filter(contains)
      .map((entry) => ({ kind, id: entry.id }))

  const opening = findOpeningAt(plan, point, reach)
  const wall = findWallAt(plan.walls, point, reach)
  const room = findRoomAt(plan, point)
  return [
    // Items are picked in the order they are seen: what is drawn on top is taken first.
    ...under(
      itemsInDrawOrder(plan.items),
      (item) => footprintContainsPoint(item, point),
      'item',
    ),
    ...under(
      plan.structures,
      (structure) => footprintContainsPoint(structure, point),
      'structure',
    ),
    ...(opening ? [{ kind: 'opening' as const, id: opening.id }] : []),
    ...(wall ? [{ kind: 'wall' as const, id: wall.id }] : []),
    ...(room ? [{ kind: 'room' as const, id: room.id }] : []),
  ]
}

/** A wall of a room is taken hold of this far inside the room as well: a thin wall is easy to miss. */
const WALL_GRAB_MARGIN_PX = 5

/** The cursor that shows a wall is moved across itself: one of the four the browser has. */
export type WallCursor =
  'ew-resize' | 'ns-resize' | 'nwse-resize' | 'nesw-resize'

/** The cursor for a wall that runs in `direction` (screen axes: Y grows down). */
export function wallCursor(direction: Point): WallCursor {
  // The wall moves square to itself. Folded into half a turn: the two ways along a line look the same.
  const degrees =
    ((Math.atan2(direction.x, -direction.y) * 180) / Math.PI + 360) % 180
  if (degrees < 22.5 || degrees >= 157.5) return 'ew-resize'
  if (degrees < 67.5) return 'nwse-resize'
  if (degrees < 112.5) return 'ns-resize'
  return 'nesw-resize'
}

/**
 * The wall of a room under a plan point, as the point its edge starts at; null when the point
 * is on the floor of the room. A side without a wall cannot be taken hold of. The wall is also
 * taken a few pixels inside the room, along its inner face.
 */
export function roomEdgeAt(
  state: EditorState,
  roomId: string,
  point: Point,
): { pointId: string; start: Point; cursor: WallCursor } | null {
  const room = state.plan.rooms.find((entry) => entry.id === roomId)
  if (!room) return null
  // A few pixels, but never more than a quarter of the room: a small room, or one seen from
  // far away, must still have a floor to be taken hold of.
  const box = boundingBox(room.points)
  const shorterSide = box
    ? Math.min(box.maxX - box.minX, box.maxY - box.minY)
    : 0
  const margin = Math.min(
    WALL_GRAB_MARGIN_PX / state.viewport.scale,
    shorterSide / 4,
  )
  const walls = roomWalls(room, state.plan.wallThickness).filter(
    (entry) => entry.thickness > 0,
  )
  const innerFace = (pointId: string) => {
    const index = room.points.findIndex((entry) => entry.id === pointId)
    return {
      a: room.points[index],
      b: room.points[(index + 1) % room.points.length],
    }
  }
  const wall =
    walls.find((entry) => polygonContainsPoint(entry.polygon, point)) ??
    // Not on a wall: the nearest one whose inner face is within reach.
    walls
      .map((entry) => ({
        entry,
        distance: distanceToSegment(point, innerFace(entry.pointId)),
      }))
      .filter((candidate) => candidate.distance <= margin)
      .sort((x, y) => x.distance - y.distance)
      .at(0)?.entry
  if (!wall) return null
  const face = innerFace(wall.pointId)
  return {
    pointId: wall.pointId,
    start: wall.polygon[0],
    cursor: wallCursor(vec.sub(face.b, face.a)),
  }
}

/** What a press at a plan point picks: the thing on top. */
export function pickAt(state: EditorState, point: Point): Selection | null {
  return pickAllAt(state, point).at(0) ?? null
}

/**
 * What an Alt + click picks: the thing under the one that was selected, so that something
 * covered (a column under a wardrobe, a rug under a table) can still be reached.
 */
export function pickBelow(
  state: EditorState,
  point: Point,
  selected: Selection | null,
): Selection | null {
  const all = pickAllAt(state, point)
  const current = all.findIndex(
    (entry) => entry.kind === selected?.kind && entry.id === selected.id,
  )
  return all.at((current + 1) % Math.max(1, all.length)) ?? null
}

/** A plan point on the selected thing, where its context menu opens when asked for from the keyboard. */
export function selectionAnchor(state: EditorState): Point | null {
  const { selection, plan } = state
  if (!selection) return null
  if (selection.kind === 'item')
    return plan.items.find((entry) => entry.id === selection.id) ?? null
  if (selection.kind === 'structure')
    return plan.structures.find((entry) => entry.id === selection.id) ?? null
  if (selection.kind === 'wall') {
    const wall = plan.walls.find((entry) => entry.id === selection.id)
    return wall ? midpointOf(wall.a, wall.b) : null
  }
  if (selection.kind === 'opening') {
    const opening = plan.openings.find((entry) => entry.id === selection.id)
    const line = opening && openingHostLine(plan, opening.host)
    return opening && line
      ? pointOnHost(line, opening.offset + opening.width / 2, 0)
      : null
  }
  const room = plan.rooms.find((entry) => entry.id === selection.id)
  return room ? polygonCentroid(room.points) : null
}
