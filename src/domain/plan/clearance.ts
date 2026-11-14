// Room that must stay free for the plan to work: the floor a door sweeps when it opens.
import {
  FLAT_ITEM_MAX_HEIGHT,
  convexPolygonsOverlap,
  footprintParts,
} from '../geometry/items'
import { doorSwingArea, openingHostLine } from './openings'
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
    if (isFlat) continue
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
