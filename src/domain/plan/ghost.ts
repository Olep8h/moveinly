// A product standing in a stand-in's place (C4): where it would go and what it would run into.
// The ghost on the plan is the product's box at the stand-in's turn, its back where the stand-in's
// back is (a deeper product grows to the front, as in `fitsInPlace`), or where `fitsInPlace`
// puts it when it fits. What it clashes with uses the same rules as the plan's warnings.
import {
  buildingObstacles,
  convexPolygonsOverlap,
  footprintParts,
  itemsCollide,
} from '../geometry/items'
import { blocksDoor, coversWindow, doorSwings, windowZones } from './clearance'
import { fitsInPlace } from './fitsInPlace'
import { itemFrame } from './freeSpaceLimits'
import type { ShapedFootprint } from '../geometry/items'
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
  const itemIds = plan.items
    .filter((other) => other.id !== product.id && itemsCollide(product, other))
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

/**
 * The product's ghost in the stand-in's place: a rectangle (the shop's sizes are a box) where
 * `fitsInPlace` puts it, or with its back where the stand-in's is when it does not fit, and what
 * it clashes with there. Null for an unknown stand-in or a size that is not a positive number.
 */
export function ghostOf(
  plan: PlanDocument,
  itemId: string,
  size: ProductBox,
): { footprint: ShapedFootprint; clashes: Clashes } | null {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  if (!item || !(size.width > 0 && size.depth > 0)) return null
  const fit = fitsInPlace(plan, itemId, size)
  const centre = fit?.fits ? fit.centre : backAligned(item, size.depth)
  const product = productItem(item, size, centre, { kind: 'rect' })
  return {
    footprint: {
      x: product.x,
      y: product.y,
      width: product.width,
      depth: product.depth,
      rotation: product.rotation,
      shape: product.shape,
    },
    clashes: clashesOf(plan, product),
  }
}
