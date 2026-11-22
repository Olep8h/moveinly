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

/** An item and everything that stands on it, directly or on something that does: their ids. */
export function stackOf(plan: PlanDocument, itemId: string): Set<string> {
  const riders = new Map<string, string[]>()
  for (const item of plan.items) {
    if (item.standsOn === undefined) continue
    const list = riders.get(item.standsOn)
    if (list) list.push(item.id)
    else riders.set(item.standsOn, [item.id])
  }
  const ids = new Set([itemId])
  const queue = [itemId]
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    for (const rider of riders.get(next) ?? []) {
      if (ids.has(rider)) continue
      ids.add(rider)
      queue.push(rider)
    }
  }
  return ids
}

/** True when `support` could hold `item`: it is under the item's middle, and the item fits under the ceiling on it. */
function canHold(plan: PlanDocument, support: Item, item: Item): boolean {
  return (
    // A rug is not something to stand on (a thin shelf on the wall is); nor is a table lamp.
    !(support.elevation === 0 && support.height <= FLAT_ITEM_MAX_HEIGHT) &&
    !standsOnSurfaces(support.kind) &&
    support.elevation + support.height + item.height <= plan.ceilingHeight &&
    footprintContainsPoint(support, item)
  )
}

/**
 * What an item would come down on: the highest thing under its middle that can hold it.
 * "Under" is what does not start above the item, what the item stands on already, and whatever
 * stands on one of those (a box on the table is under a lamp put down on the table). A shelf
 * hanging above an item on the floor is not under it. Null when it would come down on the floor.
 */
export function supportUnder(plan: PlanDocument, item: Item): Item | null {
  const own = stackOf(plan, item.id)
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
    if (!under.has(other.id) || !canHold(plan, other, item)) continue
    if (!best || other.elevation + other.height > best.elevation + best.height)
      best = other
  }
  return best
}

export interface SettleOptions {
  /**
   * The item that was just put down or moved: what it stands on is worked out afresh (it comes
   * down from what it was dragged off, and a table lamp goes up onto what it is put over).
   * "all" does this for a whole plan that is being opened: a table lamp left on the floor
   * under a table, or at the height of its top without being linked to it, is stood on it.
   * Other items are never taken up by something that is moved under them.
   */
  placed?: string
  /** While a support is being resized: what stands on it stays linked although it may be off it for now. */
  keepLinks?: boolean
}

/** A link of a table lamp of an older plan: at the height of the top of something under it. */
function supportAtElevation(plan: PlanDocument, item: Item): Item | null {
  return (
    plan.items.find(
      (other) =>
        other.id !== item.id &&
        other.elevation + other.height === item.elevation &&
        canHold(plan, other, item),
    ) ?? null
  )
}

/**
 * Brings the heights of the items in line with what stands on what:
 * - a link to an item that is gone, or that the item is no longer over, is dropped, and the
 *   item comes down to the floor;
 * - what stands on an item has its bottom at that item's top;
 * - the item named in `placed` gets its place worked out afresh (see `SettleOptions`).
 * Returns the same plan when nothing had to change.
 */
export function settleStacking(
  plan: PlanDocument,
  options: SettleOptions = {},
): PlanDocument {
  const { placed } = options
  const hasLinks = plan.items.some((item) => item.standsOn !== undefined)
  if (!hasLinks && placed === undefined) return plan

  const changed = new Map<string, Item>()
  const current = (): PlanDocument =>
    changed.size === 0
      ? plan
      : {
          ...plan,
          items: plan.items.map((item) => changed.get(item.id) ?? item),
        }
  const onFloor = (item: Item): Item => {
    const { standsOn: _was, ...rest } = item
    return { ...rest, elevation: 0 }
  }
  const put = (item: Item, support: Item | null) =>
    changed.set(
      item.id,
      support
        ? {
            ...item,
            standsOn: support.id,
            elevation: support.elevation + support.height,
          }
        : onFloor(item),
    )

  // Where what was put down now stands.
  if (placed === 'all') {
    for (const item of plan.items) {
      if (item.standsOn !== undefined || !standsOnSurfaces(item.kind)) continue
      const support =
        item.elevation === 0
          ? supportUnder(current(), item)
          : supportAtElevation(current(), item)
      if (support) put(item, support)
    }
  } else if (placed !== undefined) {
    const item = plan.items.find((entry) => entry.id === placed)
    const isStacked =
      item !== undefined &&
      (item.standsOn !== undefined ||
        (standsOnSurfaces(item.kind) && item.elevation === 0))
    if (item && isStacked) put(item, supportUnder(plan, item))
  }
  if (!hasLinks && changed.size === 0) return plan

  // Every link, from the bottom of each stack up: a thing is settled before what stands on it.
  const before = current()
  const byId = new Map(before.items.map((item) => [item.id, item]))
  const settled = new Map<string, Item>()
  const visiting = new Set<string>()
  const settle = (item: Item): Item => {
    const done = settled.get(item.id)
    if (done) return done
    let result = item
    if (item.standsOn !== undefined) {
      const below = byId.get(item.standsOn)
      // Standing on itself, round in a circle, or on something that is gone: on the floor.
      if (!below || below.id === item.id || visiting.has(item.id)) {
        result = onFloor(item)
      } else {
        visiting.add(item.id)
        const support = visiting.has(below.id) ? null : settle(below)
        visiting.delete(item.id)
        const top = support ? support.elevation + support.height : 0
        const isHeld =
          support !== null &&
          top + item.height <= before.ceilingHeight &&
          (options.keepLinks === true || footprintContainsPoint(support, item))
        if (!isHeld) result = onFloor(item)
        else if (item.elevation !== top) result = { ...item, elevation: top }
      }
    }
    settled.set(item.id, result)
    return result
  }
  let hasChanged = changed.size > 0
  const items = before.items.map((item) => {
    const result = item.standsOn === undefined ? item : settle(item)
    if (result !== item) hasChanged = true
    return result
  })
  return hasChanged ? { ...plan, items } : plan
}

/**
 * An item and what goes with it when it is moved: everything that stands on it, except what is
 * locked (it stays where it is on the plan, with whatever stands on it in turn).
 */
function looseStackOf(plan: PlanDocument, itemId: string): Set<string> {
  const stack = new Set([itemId])
  // The set grows while it is walked: each item found is asked for its own riders in turn.
  for (const id of stack)
    for (const item of plan.items)
      if (item.standsOn === id && item.locked !== true) stack.add(item.id)
  return stack
}

/** Moves an item, and with it everything that stands on it and is not locked. */
export function moveWithRiders(
  plan: PlanDocument,
  itemId: string,
  delta: Point,
): PlanDocument {
  const moved = looseStackOf(plan, itemId)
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

/**
 * Turns an item by an angle (degrees, clockwise on screen); what stands on it turns about its
 * centre with it. With `origin` (the plan as it was when a turning gesture began) the angle is
 * counted from there, and so are the places of what stands on the item: a hundred small turns
 * of one gesture then round only once.
 */
export function rotateWithRiders(
  plan: PlanDocument,
  itemId: string,
  deltaDegrees: number,
  origin: PlanDocument = plan,
): PlanDocument {
  const centre = origin.items.find((item) => item.id === itemId)
  if (!centre) return plan
  const turned = looseStackOf(plan, itemId)
  const from = new Map(origin.items.map((item) => [item.id, item]))
  const angle = (deltaDegrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return {
    ...plan,
    items: plan.items.map((item) => {
      const start = from.get(item.id)
      if (!turned.has(item.id) || !start) return item
      const dx = start.x - centre.x
      const dy = start.y - centre.y
      return {
        ...item,
        ...roundPoint({
          x: centre.x + dx * cos - dy * sin,
          y: centre.y + dx * sin + dy * cos,
        }),
        rotation: normalizeRotation(start.rotation + deltaDegrees),
      }
    }),
  }
}
