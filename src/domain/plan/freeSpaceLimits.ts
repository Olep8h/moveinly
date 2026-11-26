// What a product in an item's place must not run into, and the product itself as an item
// ("the candidate"). See docs/superpowers/specs/2026-11-25-free-space-design.md.
import {
  buildingObstacles,
  convexPolygonsOverlap,
  footprintParts,
  itemsCollide,
} from '../geometry/items'
import { blocksDoor, coversWindow, doorSwings, windowZones } from './clearance'
import { stackOf } from './stacking'
import type { WindowZone } from './clearance'
import type { Footprint } from '../geometry/items'
import type { Point } from '../geometry/vec'
import type { Item, ItemShape, PlanDocument } from './schema'

export type FreeSide = 'left' | 'right' | 'back' | 'front'
export type LimitKind = 'building' | 'item' | 'door' | 'window'

/** One thing a candidate must not overlap: a wall piece, an item, a door's swing, a window. */
export interface Limit {
  kind: LimitKind
  /** Convex pieces on the plan: where the limit is. */
  pieces: Point[][]
  blocks: (candidate: Item) => boolean
  /** For a window: the window, so that where a product would cover half of it can be worked out. */
  zone?: WindowZone
}

/** The notch of an L or U, kept in millimetres while the schema still allows it at the new size. */
function shapeAt(shape: ItemShape, width: number, depth: number): ItemShape {
  if (shape.kind === 'l')
    return shape.cutWidth < width && shape.cutDepth < depth
      ? shape
      : { kind: 'rect' }
  if (shape.kind === 'u')
    return shape.armWidth * 2 < width && shape.seatDepth < depth
      ? shape
      : { kind: 'rect' }
  return shape
}

/**
 * The item with a product's sizes in its place: the same centre, rotation, elevation and kind of
 * shape. `ignoreOverlap` is the user's word about the item, not about a product, so it goes.
 */
export function candidateOf(
  item: Item,
  size: { width: number; depth: number; height: number },
): Item {
  const { ignoreOverlap: _ignored, clearanceUnder, seatHeight, ...rest } = item
  return {
    ...rest,
    ...size,
    shape: shapeAt(item.shape, size.width, size.depth),
    ...(clearanceUnder !== undefined && clearanceUnder < size.height
      ? { clearanceUnder }
      : {}),
    ...(seatHeight !== undefined
      ? { seatHeight: Math.min(seatHeight, size.height) }
      : {}),
  }
}

/**
 * Everything around an item that a product in its place must not run into: the building, other
 * items (not the item itself, not what stands on it, not those the user said may overlap),
 * the swings of doors and the windows.
 */
export function limitsAround(plan: PlanDocument, item: Item): Limit[] {
  const own = stackOf(plan, item.id)
  const building = buildingObstacles(plan).map((piece): Limit => ({
    kind: 'building',
    pieces: [piece],
    blocks: (candidate) =>
      footprintParts(candidate).some((part) =>
        convexPolygonsOverlap(part, piece),
      ),
  }))
  const items = plan.items
    .filter((other) => !own.has(other.id) && !other.ignoreOverlap)
    .map((other): Limit => ({
      kind: 'item',
      pieces: footprintParts(other),
      blocks: (candidate) => itemsCollide(candidate, other),
    }))
  const doors = doorSwings(plan).map((swing): Limit => ({
    kind: 'door',
    pieces: [swing.area],
    blocks: (candidate) => blocksDoor(candidate, swing),
  }))
  const windows = windowZones(plan).map((zone): Limit => ({
    kind: 'window',
    pieces: [zone.area],
    blocks: (candidate) => coversWindow(candidate, zone),
    zone,
  }))
  return [...building, ...items, ...doors, ...windows]
}

/** Turns plan points into an item's own frame (origin at its centre, the back towards -y) and back. */
export interface ItemFrame {
  toLocal: (p: Point) => Point
  toPlan: (p: Point) => Point
}

export function itemFrame(item: Footprint): ItemFrame {
  const angle = (item.rotation * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return {
    toLocal: (p) => {
      const dx = p.x - item.x
      const dy = p.y - item.y
      return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos }
    },
    toPlan: (p) => ({
      x: item.x + p.x * cos - p.y * sin,
      y: item.y + p.x * sin + p.y * cos,
    }),
  }
}
