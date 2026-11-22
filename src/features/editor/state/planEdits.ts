import {
  DEFAULT_DOOR,
  DEFAULT_WINDOW,
  MAX_COORDINATE,
  boundingBox,
  clampOpeningOffset,
  collidingItemIds,
  doorBlockingItemIds,
  findOpeningHostAt,
  isOpeningSpanFree,
  isSimplePolygon,
  itemPolygon,
  settleProductSizes,
  settleStacking,
} from '#/domain'
import { ITEM_PLACEMENT_GAP_MM } from './constants'
import type {
  SettleOptions,
  Item,
  Opening,
  OpeningHost,
  PlanDocument,
  Point,
  Room,
  Wall,
} from '#/domain'
import type { DraftOpening, Selection } from './types'

/**
 * True when two values of a plan document hold the same data (plain objects, arrays and primitives).
 * An edit that produced an equal copy changed nothing: it must not become an undo step.
 */
export function isSameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  return (
    keysA.length === keysB.length &&
    keysA.every(
      (key) =>
        key in b &&
        isSameValue(
          (a as Record<string, unknown>)[key],
          (b as Record<string, unknown>)[key],
        ),
    )
  )
}

/** False for a point with NaN or an infinity in it: such a move or position is ignored, never stored. */
export function isFinitePoint(point: Point): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y)
}

/** True for a point within the coordinates a plan document can hold. Nothing is moved further out than that. */
export function isOnPlan(point: Point): boolean {
  return (
    Math.abs(point.x) <= MAX_COORDINATE && Math.abs(point.y) <= MAX_COORDINATE
  )
}

/** Returns a plan with one room replaced, or the same plan when the room does not exist or did not change. */
export function updateRoom(
  plan: PlanDocument,
  roomId: string,
  update: (room: Room) => Room,
): PlanDocument {
  const room = plan.rooms.find((candidate) => candidate.id === roomId)
  if (!room) return plan
  const updated = update(room)
  if (updated === room || isSameValue(updated, room)) return plan
  return {
    ...plan,
    rooms: plan.rooms.map((candidate) =>
      candidate === room ? updated : candidate,
    ),
  }
}

/** Returns a plan with one free wall replaced, or the same plan when it does not exist or did not change. */
export function updateWall(
  plan: PlanDocument,
  wallId: string,
  update: (wall: Wall) => Wall,
): PlanDocument {
  const wall = plan.walls.find((candidate) => candidate.id === wallId)
  if (!wall) return plan
  const updated = update(wall)
  if (updated === wall || isSameValue(updated, wall)) return plan
  return {
    ...plan,
    walls: plan.walls.map((candidate) =>
      candidate === wall ? updated : candidate,
    ),
  }
}

/** The two state fields that describe the selection, kept in step. */
export function selected(selection: Selection | null) {
  return {
    selection,
    selectedRoomId: selection?.kind === 'room' ? selection.id : null,
  }
}

export function selectionExists(
  plan: PlanDocument,
  selection: Selection,
): boolean {
  const collections = {
    room: plan.rooms,
    wall: plan.walls,
    structure: plan.structures,
    opening: plan.openings,
    item: plan.items,
  }
  return collections[selection.kind].some((entry) => entry.id === selection.id)
}

/** The selection after a change to the plan: cleared when what was selected is gone. */
export function keptSelection(plan: PlanDocument, selection: Selection | null) {
  return selected(
    selection && selectionExists(plan, selection) ? selection : null,
  )
}

/** Returns a plan with one opening replaced, or the same plan when it does not exist or did not change. */
export function updateOpening(
  plan: PlanDocument,
  openingId: string,
  update: (opening: Opening) => Opening,
): PlanDocument {
  const opening = plan.openings.find((candidate) => candidate.id === openingId)
  if (!opening) return plan
  const updated = update(opening)
  if (updated === opening || isSameValue(updated, opening)) return plan
  return {
    ...plan,
    openings: plan.openings.map((candidate) =>
      candidate === opening ? updated : candidate,
    ),
  }
}

/**
 * A plan after its products, their links or a lock changed: items that follow a product take
 * its size, links to products that are gone end, and what stands on a resized item follows
 * its height. The same plan when nothing changes.
 */
export function withProductSizes(plan: PlanDocument): PlanDocument {
  const sized = settleProductSizes(plan)
  return sized === plan ? plan : settleStacking(sized)
}

/** Returns a plan with one item replaced, or the same plan when it does not exist or did not change. */
export function updateItem(
  plan: PlanDocument,
  itemId: string,
  update: (item: Item) => Item,
  settle: SettleOptions = {},
): PlanDocument {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  if (!item) return plan
  const updated = update(item)
  if (updated === item || isSameValue(updated, item)) return plan
  // Whatever changed, heights follow what stands on what (see `settleStacking`).
  return settleStacking(
    {
      ...plan,
      items: plan.items.map((candidate) =>
        candidate === item ? updated : candidate,
      ),
    },
    settle,
  )
}

/** A rectangle on the plan, in millimetres. */
export interface PlanArea {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** How many rings of places around the wanted one are tried for a new item. */
const PLACEMENT_RINGS = 4

/**
 * Adds an item to the plan. If it would land on a wall or another item, the nearest free place
 * around it is taken instead: beside it first, then further out, one item size at a time.
 * With `area` (the part of the view that is not under a panel) only places inside it count.
 * When nothing is free the item goes where it was wanted, overlapping.
 */
export function withPlacedItem(
  plan: PlanDocument,
  item: Item,
  area?: PlanArea,
): PlanDocument {
  const box = boundingBox(itemPolygon(item))
  const width = box ? box.maxX - box.minX : item.width
  const depth = box ? box.maxY - box.minY : item.depth
  const steps: Array<[number, number]> = []
  for (let dx = -PLACEMENT_RINGS; dx <= PLACEMENT_RINGS; dx++)
    for (let dy = -PLACEMENT_RINGS; dy <= PLACEMENT_RINGS; dy++)
      steps.push([dx, dy])
  // Nearest first; at the same distance to the right, then left, then below, then above.
  const order = ([dx, dy]: [number, number]) =>
    (dx * dx + dy * dy) * 10 + (dy === 0 ? (dx > 0 ? 0 : 1) : dy > 0 ? 2 : 3)
  steps.sort((a, b) => order(a) - order(b))

  for (const [dx, dy] of steps) {
    const candidate = {
      ...item,
      x: Math.round(item.x + dx * (width + ITEM_PLACEMENT_GAP_MM)),
      y: Math.round(item.y + dy * (depth + ITEM_PLACEMENT_GAP_MM)),
    }
    const isInView =
      !area ||
      (dx === 0 && dy === 0) ||
      (candidate.x - width / 2 >= area.minX &&
        candidate.x + width / 2 <= area.maxX &&
        candidate.y - depth / 2 >= area.minY &&
        candidate.y + depth / 2 <= area.maxY)
    if (!isInView) continue
    const placed = { ...plan, items: [...plan.items, candidate] }
    // Free means: on nothing, and not where a door opens.
    if (
      !collidingItemIds(placed).has(item.id) &&
      !doorBlockingItemIds(placed).has(item.id)
    )
      return placed
  }
  return { ...plan, items: [...plan.items, item] }
}

/** True when two plans are the same apart from the plan image, which is not part of the undo history. */
export function differOnlyInUnderlay(
  a: PlanDocument,
  b: PlanDocument,
): boolean {
  // Entry by entry: an action that rebuilt a list without changing it is not a step to undo.
  const sameEntries = <T>(x: ReadonlyArray<T>, y: ReadonlyArray<T>) =>
    x === y || (x.length === y.length && x.every((entry, i) => entry === y[i]))
  return (
    sameEntries(a.rooms, b.rooms) &&
    sameEntries(a.walls, b.walls) &&
    sameEntries(a.structures, b.structures) &&
    sameEntries(a.openings, b.openings) &&
    sameEntries(a.items, b.items) &&
    sameEntries(a.products, b.products) &&
    a.ceilingHeight === b.ceilingHeight &&
    a.wallThickness === b.wallThickness
  )
}

export function sameIds(
  a: ReadonlySet<string>,
  b: ReadonlySet<string>,
): boolean {
  return a.size === b.size && [...a].every((id) => b.has(id))
}

/** Where a new opening of this type would go for a pointer position; null away from walls or on a wall too short. */
export function openingPlacement(
  plan: PlanDocument,
  type: Opening['type'],
  point: Point,
  toleranceMm: number,
): DraftOpening | null {
  const hit = findOpeningHostAt(plan, point, toleranceMm)
  if (!hit) return null
  const { width } = type === 'door' ? DEFAULT_DOOR : DEFAULT_WINDOW
  // Centred on the pointer, pulled back inside the wall near its ends.
  const offset = clampOpeningOffset(
    hit.line.length,
    width,
    hit.along - width / 2,
  )
  if (offset === null) return null
  return {
    type,
    host: hit.host,
    offset,
    width,
    isFree: isOpeningSpanFree(plan, hit.host, offset, width),
  }
}

export function isRoomEdgeHost(
  host: OpeningHost,
  roomId: string,
  pointId: string,
): boolean {
  return (
    host.kind === 'roomEdge' &&
    host.roomId === roomId &&
    host.pointId === pointId
  )
}

/**
 * Replaces the points of a room, unless the new contour is not a valid room
 * (walls crossing, no area), in which case the room is returned unchanged.
 */
export function withPoints(room: Room, points: Room['points']): Room {
  return isSimplePolygon(points) ? { ...room, points } : room
}
