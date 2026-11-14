// Room that must stay free for the plan to work: the floor a door sweeps when it opens,
// and the space in front of a window.
import {
  FLAT_ITEM_MAX_HEIGHT,
  convexPolygonsOverlap,
  footprintParts,
} from '../geometry/items'
import { doorSwingArea, openingHostLine, pointOnHost } from './openings'
import { dot, sub } from '../geometry/vec'
import type { PlanDocument } from './schema'

/**
 * Ids of the items a door cannot open past: they stand in the quarter circle its leaf sweeps.
 * A rug does not stop a door, and neither does something hung above the top of the door.
 * In the order of `plan.items`.
 */
export function doorBlockingItemIds(plan: PlanDocument): Set<string> {
  const swings = plan.openings.flatMap((opening) => {
    if (opening.type !== 'door') return []
    const line = openingHostLine(plan, opening.host)
    const area = line ? doorSwingArea(line, opening) : []
    // The top of the door, above the floor.
    return area.length >= 3
      ? [{ area, height: opening.sillHeight + opening.height }]
      : []
  })
  const blocking = new Set<string>()
  if (swings.length === 0) return blocking

  for (const item of plan.items) {
    const isFlat = item.elevation === 0 && item.height <= FLAT_ITEM_MAX_HEIGHT
    if (isFlat || item.ignoreOverlap) continue
    const parts = footprintParts(item)
    const isInTheWay = swings.some(
      (swing) =>
        item.elevation < swing.height &&
        parts.some((part) => convexPolygonsOverlap(part, swing.area)),
    )
    if (isInTheWay) blocking.add(item.id)
  }
  return blocking
}

/** How far in front of a window (millimetres) furniture counts as standing before it. */
const WINDOW_FRONT_DEPTH = 300

/**
 * Ids of the items that stand in front of a window and cover more than half of its glass, both
 * sideways and in height: a wardrobe before a window, a tall shelf before one that reaches the
 * floor. For a window of a room only that room's side counts. A warning, not a rule.
 * In the order of `plan.items`.
 */
export function windowBlockingItemIds(plan: PlanDocument): Set<string> {
  const windows = plan.openings.flatMap((opening) => {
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
  const blocking = new Set<string>()
  if (windows.length === 0) return blocking

  for (const item of plan.items) {
    if (item.ignoreOverlap) continue
    const parts = footprintParts(item)
    const covers = windows.some((window) => {
      const height =
        Math.min(item.elevation + item.height, window.top) -
        Math.max(item.elevation, window.bottom)
      if (height * 2 <= window.top - window.bottom) return false
      const before = parts.filter((part) =>
        convexPolygonsOverlap(part, window.area),
      )
      if (before.length === 0) return false
      // How much of the window's width the item stands in front of.
      const along = before
        .flat()
        .map((point) =>
          dot(sub(point, window.line.start), window.line.direction),
        )
      const width =
        Math.min(Math.max(...along), window.far) -
        Math.max(Math.min(...along), window.near)
      return width * 2 > window.far - window.near
    })
    if (covers) blocking.add(item.id)
  }
  return blocking
}
