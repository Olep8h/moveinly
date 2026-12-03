// Which room an item is in (room budget, D1). An item belongs to the room whose inner contour
// holds its centre; failing that, to the room whose walls do (an item pushed into a wall).
// Where rooms overlap, the one drawn last wins, as on the canvas. An item standing on another
// belongs to the room of the bottom of its stack, so a lamp follows its table.
import { polygonContainsPoint } from '../geometry/polygon'
import { roomOuterOutline } from '../geometry/walls'
import type { Item, PlanDocument } from './schema'

function roomAtCentre(plan: PlanDocument, item: Item): string | null {
  const centre = { x: item.x, y: item.y }
  for (let index = plan.rooms.length - 1; index >= 0; index--) {
    const room = plan.rooms[index]
    if (polygonContainsPoint(room.points, centre)) return room.id
  }
  for (let index = plan.rooms.length - 1; index >= 0; index--) {
    const room = plan.rooms[index]
    const outline = roomOuterOutline(room, plan.wallThickness)
    if (outline.length >= 3 && polygonContainsPoint(outline, centre))
      return room.id
  }
  return null
}

/** The bottom of the stack the item stands in (the item itself when it stands on the floor). */
function bottomOf(item: Item, byId: ReadonlyMap<string, Item>): Item {
  const visited = new Set<string>([item.id])
  let current = item
  while (current.standsOn !== undefined) {
    const below = byId.get(current.standsOn)
    if (!below || visited.has(below.id)) break
    visited.add(below.id)
    current = below
  }
  return current
}

function roomsOfItems(plan: PlanDocument): Map<string, string | null> {
  const byId = new Map(plan.items.map((entry) => [entry.id, entry]))
  const ofBottom = new Map<string, string | null>()
  const result = new Map<string, string | null>()
  for (const entry of plan.items) {
    const bottom = bottomOf(entry, byId)
    let room = ofBottom.get(bottom.id)
    if (room === undefined) {
      room = roomAtCentre(plan, bottom)
      ofBottom.set(bottom.id, room)
    }
    result.set(entry.id, room)
  }
  return result
}

/** Id of the room the item is in, or null when it is in none (or there is no such item). */
export function roomOfItem(plan: PlanDocument, itemId: string): string | null {
  const byId = new Map(plan.items.map((entry) => [entry.id, entry]))
  const entry = byId.get(itemId)
  if (!entry) return null
  return roomAtCentre(plan, bottomOf(entry, byId))
}

/** The items in a room, in plan order. Every item is in at most one room. */
export function itemsInRoom(plan: PlanDocument, roomId: string): Item[] {
  if (!plan.rooms.some((room) => room.id === roomId)) return []
  const rooms = roomsOfItems(plan)
  return plan.items.filter((entry) => rooms.get(entry.id) === roomId)
}
