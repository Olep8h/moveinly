// The places of a room (room budget, D1): every item in it with its role in the set and how
// much its kind matters. Only a `place` (an empty stand-in of a catalogue kind, not locked)
// takes a product.
import { catalogueKindsFor } from '../catalogue/kinds'
import { compareIds } from './roomBudget'
import { itemsInRoom } from './roomItems'
import type { Item, PlanDocument } from './schema'

export type PlaceRole = 'place' | 'chosen' | 'not-in-catalogue' | 'locked'
export type PlaceWeight = 1 | 2 | 3

export interface RoomPlace {
  itemId: string
  kind: string
  role: PlaceRole
  weight: PlaceWeight
}

const HEAVY = new Set([
  'sofa',
  'sofa_bed',
  'sofa_corner',
  'sofa_u',
  'bed',
  'bed_single',
  'wardrobe',
  'table',
  'table_round',
  'desk',
  'sideboard',
  'dresser',
])
const MIDDLE = new Set([
  'armchair',
  'bookshelf',
  'shelf',
  'tv_stand',
  'coffee_table',
  'chair',
  'office_chair',
  'bar_stool',
  'bench',
  'shoe_cabinet',
  'bathroom_cabinet',
  'nightstand',
])

/** How much a kind matters in a room's set: 3 the big pieces, 2 the middle ones, 1 the rest. */
export function kindWeight(kind: string): PlaceWeight {
  if (HEAVY.has(kind)) return 3
  if (MIDDLE.has(kind)) return 2
  return 1
}

function roleOf(item: Item): PlaceRole {
  if (item.productId !== undefined) return 'chosen'
  if (catalogueKindsFor(item.kind).length === 0) return 'not-in-catalogue'
  if (item.locked === true) return 'locked'
  return 'place'
}

/**
 * Every item in the room with its role in the set: weight first (descending), then the larger
 * footprint, then the id. Only `place` entries take a product.
 */
export function roomPlaces(plan: PlanDocument, roomId: string): RoomPlace[] {
  return itemsInRoom(plan, roomId)
    .map((item) => ({
      place: {
        itemId: item.id,
        kind: item.kind,
        role: roleOf(item),
        weight: kindWeight(item.kind),
      },
      area: item.width * item.depth,
    }))
    .sort(
      (a, b) =>
        b.place.weight - a.place.weight ||
        b.area - a.area ||
        compareIds(a.place.itemId, b.place.itemId),
    )
    .map((entry) => entry.place)
}
