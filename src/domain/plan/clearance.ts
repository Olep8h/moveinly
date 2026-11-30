// Room that must stay free for the plan to work: the floor a door sweeps when it opens,
// and the space in front of a window.
import {
  FLAT_ITEM_MAX_HEIGHT,
  convexPolygonsOverlap,
  footprintParts,
} from '../geometry/items'
import { doorSwingArea, openingHostLine, pointOnHost } from './openings'
import { dot, sub } from '../geometry/vec'
import type { HostLine } from './openings'
import type { Point } from '../geometry/vec'
import type { Item, PlanDocument } from './schema'

/** The floor a door's leaf sweeps, and the top of the door above the floor. */
export interface DoorSwing {
  area: Point[]
  top: number
}

/** The quarter circles the doors of a plan sweep. Sliding and pocket doors and passages sweep none. */
export function doorSwings(plan: PlanDocument): DoorSwing[] {
  return plan.openings.flatMap((opening) => {
    if (opening.type !== 'door') return []
    const line = openingHostLine(plan, opening.host)
    const area = line ? doorSwingArea(line, opening) : []
    return area.length >= 3
      ? [{ area, top: opening.sillHeight + opening.height }]
      : []
  })
}

/** True when the item stands where the door opens. A rug does not stop a door, nor does something hung above it. */
export function blocksDoor(item: Item, swing: DoorSwing): boolean {
  const isFlat = item.elevation === 0 && item.height <= FLAT_ITEM_MAX_HEIGHT
  if (isFlat || item.ignoreOverlap) return false
  return (
    item.elevation < swing.top &&
    footprintParts(item).some((part) => convexPolygonsOverlap(part, swing.area))
  )
}

/**
 * Ids of the items a door cannot open past: they stand in the quarter circle its leaf sweeps.
 * A rug does not stop a door, and neither does something hung above the top of the door.
 * In the order of `plan.items`.
 */
export function doorBlockingItemIds(plan: PlanDocument): Set<string> {
  const swings = doorSwings(plan)
  return new Set(
    plan.items
      .filter((item) => swings.some((swing) => blocksDoor(item, swing)))
      .map((item) => item.id),
  )
}

/** How far in front of a window (millimetres) furniture counts as standing before it. */
export const WINDOW_FRONT_DEPTH = 300

/** A window and the floor in front of it, measured along its host line. */
export interface WindowZone {
  line: HostLine
  /** Where the glass starts and ends along the host line. */
  near: number
  far: number
  /** The floor in front of the window (on both sides of a free wall). */
  area: Point[]
  /** The glass's bottom and top above the floor. */
  bottom: number
  top: number
}

/** The zones in front of the windows of a plan. For a window of a room only that room's side counts. */
export function windowZones(plan: PlanDocument): WindowZone[] {
  return plan.openings.flatMap((opening) => {
    if (opening.type !== 'window') return []
    const line = openingHostLine(plan, opening.host)
    if (!line) return []
    const near = opening.offset
    const far = opening.offset + opening.width
    // A room is on the side of its edge away from the wall; a free wall has a room on each side.
    const isRoomEdge = opening.host.kind === 'roomEdge'
    const from =
      isRoomEdge && line.bandFrom < 0
        ? line.bandTo
        : line.bandFrom - WINDOW_FRONT_DEPTH
    const to =
      isRoomEdge && line.bandFrom >= 0
        ? line.bandFrom
        : line.bandTo + WINDOW_FRONT_DEPTH
    return [
      {
        line,
        near,
        far,
        area: [
          pointOnHost(line, near, from),
          pointOnHost(line, far, from),
          pointOnHost(line, far, to),
          pointOnHost(line, near, to),
        ],
        bottom: opening.sillHeight,
        top: opening.sillHeight + opening.height,
      },
    ]
  })
}

/** True when the item stands in front of the window and covers more than half of its glass, sideways and in height. */
export function coversWindow(item: Item, zone: WindowZone): boolean {
  if (item.ignoreOverlap) return false
  const height =
    Math.min(item.elevation + item.height, zone.top) -
    Math.max(item.elevation, zone.bottom)
  if (height * 2 <= zone.top - zone.bottom) return false
  const before = footprintParts(item).filter((part) =>
    convexPolygonsOverlap(part, zone.area),
  )
  if (before.length === 0) return false
  // How much of the window's width the item stands in front of.
  const along = before
    .flat()
    .map((point) => dot(sub(point, zone.line.start), zone.line.direction))
  const width =
    Math.min(Math.max(...along), zone.far) -
    Math.max(Math.min(...along), zone.near)
  return width * 2 > zone.far - zone.near
}

/**
 * Ids of the items that stand in front of a window and cover more than half of its glass, both
 * sideways and in height: a wardrobe before a window, a tall shelf before one that reaches the
 * floor. For a window of a room only that room's side counts. A warning, not a rule.
 * In the order of `plan.items`.
 */
export function windowBlockingItemIds(plan: PlanDocument): Set<string> {
  const zones = windowZones(plan)
  return new Set(
    plan.items
      .filter((item) => zones.some((zone) => coversWindow(item, zone)))
      .map((item) => item.id),
  )
}
