// A product standing in a stand-in's place (C4): the stand-in at the product's size, and what it
// runs into there, by the same rules as the plan's warnings. What stands on the stand-in (a lamp
// on a table) goes with it and is never in its way. Used by the placement and the ghost.
import {
  buildingObstacles,
  convexPolygonsOverlap,
  footprintParts,
  itemsCollide,
} from '../geometry/items'
import { blocksDoor, coversWindow, doorSwings, windowZones } from './clearance'
import { itemFrame } from './freeSpaceLimits'
import { stackOf } from './stacking'
import type { Point } from '../geometry/vec'
import type { Item, ItemShape, PlanDocument } from './schema'

export interface ProductBox {
  width: number
  depth: number
  height?: number
}

export interface Clashes {
  walls: boolean
  itemIds: string[]
  doorIds: string[]
  windowIds: string[]
}

/** The stand-in's centre with its back kept where it is, for a product `depth` deep. */
export function backAligned(item: Item, depth: number): Point {
  const centre = itemFrame(item).toPlan({ x: 0, y: (depth - item.depth) / 2 })
  return { x: Math.round(centre.x), y: Math.round(centre.y) }
}

/** The stand-in as the product would be: its size, at `centre`, never turned. */
export function productItem(
  item: Item,
  size: ProductBox,
  centre: Point,
  shape: ItemShape,
): Item {
  const { ignoreOverlap: _ignored, ...rest } = item
  return {
    ...rest,
    x: centre.x,
    y: centre.y,
    width: size.width,
    depth: size.depth,
    height: size.height ?? item.height,
    shape,
  }
}

/** What `product` (standing in for an item of the plan, same id) runs into. */
export function clashesOf(plan: PlanDocument, product: Item): Clashes {
  const parts = footprintParts(product)
  const walls = buildingObstacles(plan).some((obstacle) =>
    parts.some((part) => convexPolygonsOverlap(part, obstacle)),
  )
  const riders = stackOf(plan, product.id)
  const itemIds = plan.items
    .filter(
      (other) =>
        other.id !== product.id &&
        !riders.has(other.id) &&
        itemsCollide(product, other),
    )
    .map((other) => other.id)
  const doorIds = plan.openings
    .filter((opening) =>
      doorSwings({ ...plan, openings: [opening] }).some((swing) =>
        blocksDoor(product, swing),
      ),
    )
    .map((opening) => opening.id)
  const windowIds = plan.openings
    .filter((opening) =>
      windowZones({ ...plan, openings: [opening] }).some((zone) =>
        coversWindow(product, zone),
      ),
    )
    .map((opening) => opening.id)
  return { walls, itemIds, doorIds, windowIds }
}

export const isClear = (clashes: Clashes) =>
  !clashes.walls &&
  clashes.itemIds.length === 0 &&
  clashes.doorIds.length === 0 &&
  clashes.windowIds.length === 0
