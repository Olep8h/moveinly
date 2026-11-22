// What stands on what. An item that stands on another (`standsOn`) has its bottom at the top of
// that item, and goes where that item goes. The plan and its 3D model both read the one
// number this keeps right: the item's `elevation`.
import {
  FLAT_ITEM_MAX_HEIGHT,
  footprintContainsPoint,
  normalizeRotation,
} from '../geometry/items'
import { roundPoint } from '../geometry/vec'
import type { Point } from '../geometry/vec'
import type { Item, PlanDocument } from './schema'

/** The kinds of thing that are put on other things: dropped over a table, a lamp stands on it. */
const SURFACE_KINDS: ReadonlySet<string> = new Set(['table_lamp'])

/** True for a kind of item that stands on a table, a shelf or a chest when it is put over one. */
export function standsOnSurfaces(kind: string): boolean {
  return SURFACE_KINDS.has(kind)
}

/** The items that stand directly on an item. */
export function ridersOf(plan: PlanDocument, itemId: string): Item[] {
  return plan.items.filter((item) => item.standsOn === itemId)
}

/** An item and everything that stands on it, directly or on something that does. */
function withAllRiders(plan: PlanDocument, itemId: string): Set<string> {
  const ids = new Set([itemId])
  for (let grew = true; grew;) {
    grew = false
    for (const item of plan.items) {
      if (item.standsOn !== undefined && ids.has(item.standsOn)) {
        if (!ids.has(item.id)) grew = true
        ids.add(item.id)
      }
    }
  }
  return ids
}

/**
 * What an item would come down on: the highest thing under its middle that is not above it,
 * is more than a rug, leaves it room under the ceiling, and does not itself stand on the item.
 * Null when it would come down on the floor.
 */
export function supportUnder(plan: PlanDocument, item: Item): Item | null {
  const own = withAllRiders(plan, item.id)
  const canHold = (other: Item) =>
    !own.has(other.id) &&
    // A rug is not something to stand on; a thin shelf on the wall is.
    !(other.elevation === 0 && other.height <= FLAT_ITEM_MAX_HEIGHT) &&
    other.elevation + other.height + item.height <= plan.ceilingHeight &&
    footprintContainsPoint(other, item)
  // What is under the item: what does not start above it, what it stands on already, and
  // whatever stands on one of those (a box on the table is under a lamp put down on the table).
  const under = new Set<string>()
  for (let grew = true; grew;) {
    grew = false
    for (const other of plan.items) {
      if (under.has(other.id) || own.has(other.id)) continue
      const isUnder =
        other.elevation <= item.elevation ||
        item.standsOn === other.id ||
        (other.standsOn !== undefined && under.has(other.standsOn))
      if (!isUnder) continue
      under.add(other.id)
      grew = true
    }
  }
  let best: Item | null = null
  for (const other of plan.items) {
    if (!under.has(other.id) || !canHold(other)) continue
    if (!best || other.elevation + other.height > best.elevation + best.height)
      best = other
  }
  return best
}

/**
 * Brings the heights of the items in line with what stands on what:
 * - a link to an item that is gone, or that the item is no longer over, is dropped, and the
 *   item comes down to the floor;
 * - a thing of a kind that is put on other things (a table lamp), standing on the floor over
 *   something that can hold it, stands on that;
 * - what stands on an item has its bottom at that item's top.
 * Returns the same plan when nothing had to change.
 */
export function settleStacking(plan: PlanDocument): PlanDocument {
  if (
    !plan.items.some(
      (item) => item.standsOn !== undefined || standsOnSurfaces(item.kind),
    )
  )
    return plan

  let current = plan
  const replace = (item: Item, next: Item) => {
    current = {
      ...current,
      items: current.items.map((entry) =>
        entry.id === item.id ? next : entry,
      ),
    }
  }
  const toFloor = (item: Item) => {
    const { standsOn: _was, ...rest } = item
    replace(item, { ...rest, elevation: 0 })
  }

  // From the bottom of every stack up, so that a thing is settled before what stands on it.
  // Each pass settles at least one level; a plan cannot be deeper than it has items.
  for (let pass = 0; pass <= plan.items.length; pass++) {
    let hasChanged = false
    for (const id of current.items.map((item) => item.id)) {
      const item = current.items.find((entry) => entry.id === id)
      if (!item) continue
      if (item.standsOn !== undefined) {
        const support = current.items.find(
          (entry) => entry.id === item.standsOn,
        )
        const isHeld =
          support !== undefined &&
          support.id !== item.id &&
          !withAllRiders(current, item.id).has(support.id) &&
          footprintContainsPoint(support, item) &&
          support.elevation + support.height + item.height <=
            current.ceilingHeight
        if (!isHeld) {
          toFloor(item)
          hasChanged = true
        } else if (item.elevation !== support.elevation + support.height) {
          replace(item, {
            ...item,
            elevation: support.elevation + support.height,
          })
          hasChanged = true
        }
      } else if (standsOnSurfaces(item.kind) && item.elevation === 0) {
        const support = supportUnder(current, item)
        if (support) {
          replace(item, {
            ...item,
            standsOn: support.id,
            elevation: support.elevation + support.height,
          })
          hasChanged = true
        }
      }
    }
    if (!hasChanged) break
  }
  return current
}

/** Moves an item, and with it everything that stands on it. */
export function moveWithRiders(
  plan: PlanDocument,
  itemId: string,
  delta: Point,
): PlanDocument {
  const moved = withAllRiders(plan, itemId)
  return {
    ...plan,
    items: plan.items.map((item) =>
      moved.has(item.id)
        ? {
            ...item,
            ...roundPoint({ x: item.x + delta.x, y: item.y + delta.y }),
          }
        : item,
    ),
  }
}

/** Turns an item by an angle (degrees, clockwise on screen); what stands on it turns about its centre with it. */
export function rotateWithRiders(
  plan: PlanDocument,
  itemId: string,
  deltaDegrees: number,
): PlanDocument {
  const centre = plan.items.find((item) => item.id === itemId)
  if (!centre) return plan
  const turned = withAllRiders(plan, itemId)
  const angle = (deltaDegrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return {
    ...plan,
    items: plan.items.map((item) => {
      if (!turned.has(item.id)) return item
      const dx = item.x - centre.x
      const dy = item.y - centre.y
      return {
        ...item,
        ...roundPoint({
          x: centre.x + dx * cos - dy * sin,
          y: centre.y + dx * sin + dy * cos,
        }),
        rotation: normalizeRotation(item.rotation + deltaDegrees),
      }
    }),
  }
}
