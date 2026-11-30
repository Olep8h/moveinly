// What the product's ghost draws, in plan millimetres: its outline where it would stand, and
// the outlines of what it would clash with there (walls, furniture, door swings, window fronts).
import {
  buildingObstacles,
  convexPolygonsOverlap,
  doorSwings,
  footprintOutline,
  footprintParts,
  ghostOf,
  windowZones,
} from '#/domain'
import type { PlanDocument, Point } from '#/domain'
import type { CatalogueGhost } from '../state/types'

export interface GhostShapes {
  outline: Point[]
  /** Every outline of something the product would clash with. */
  clashes: Point[][]
}

/** The ghost's drawing; null when it cannot be drawn (the stand-in is gone, a size is 0). */
export function ghostShapes(
  plan: PlanDocument,
  ghost: CatalogueGhost,
): GhostShapes | null {
  const drawn = ghostOf(plan, ghost.itemId, ghost.size)
  if (!drawn) return null
  const { footprint, clashes } = drawn
  const parts = footprintParts(footprint)
  const only = (id: string) => ({
    ...plan,
    openings: plan.openings.filter((opening) => opening.id === id),
  })
  const walls = clashes.walls
    ? buildingObstacles(plan).filter((obstacle) =>
        parts.some((part) => convexPolygonsOverlap(part, obstacle)),
      )
    : []
  return {
    outline: footprintOutline(footprint),
    clashes: [
      ...walls,
      ...plan.items
        .filter((item) => clashes.itemIds.includes(item.id))
        .map(footprintOutline),
      ...clashes.doorIds.flatMap((id) =>
        doorSwings(only(id)).map((swing) => swing.area),
      ),
      ...clashes.windowIds.flatMap((id) =>
        windowZones(only(id)).map((zone) => zone.area),
      ),
    ],
  }
}
