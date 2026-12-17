// What the sheets say about rooms, furniture, doors and windows. Every text that a person typed
// goes through `printable`.
import { formatArea, formatLength, isFloorLength, polygonArea } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { printable } from './printable'
import type { Item, Opening, PlanDocument, Product, Room } from '#/domain'

export const cm = (mm: number) =>
  formatLength(mm, { unit: 'cm', locale: getLocale() })

/** The name of each room by its id; one without a name is "Room 2" by its place in the plan. */
export function roomNames(plan: PlanDocument): Map<string, string> {
  return new Map(
    plan.rooms.map((room, index) => [
      room.id,
      printable(room.name) || m.plan_pdf_room_numbered({ number: index + 1 }),
    ]),
  )
}

export const roomArea = (room: Room) =>
  formatArea(polygonArea(room.points), getLocale())

export const itemName = (item: Item) =>
  printable(item.name) || m.editor_item_unnamed()

/** The lines under a piece of furniture in the list: its size, how high it hangs, its product. */
export function itemDetails(
  item: Item,
  products: ReadonlyArray<Product>,
): string[] {
  const product = products.find((entry) => entry.id === item.productId)
  const productLine = product
    ? printable([product.name, product.store].filter(Boolean).join(', '))
    : ''
  return [
    m.plan_pdf_item_size({
      width: cm(item.width),
      depth: cm(item.depth),
      height: cm(item.height),
    }),
    // What stands on another piece is as high as that piece: not worth a line.
    ...(item.elevation > 0 && item.standsOn === undefined
      ? [m.plan_pdf_item_elevation({ height: cm(item.elevation) })]
      : []),
    ...(productLine !== '' && productLine !== itemName(item)
      ? [productLine]
      : []),
  ]
}

const OPENING_NAMES = {
  door: m.editor_door_title,
  window: m.editor_window_title,
  passage: m.editor_passage_title,
} as const

export const openingName = (opening: Opening) => OPENING_NAMES[opening.type]()

export function openingSize(opening: Opening): string {
  const size = { width: cm(opening.width), height: cm(opening.height) }
  return opening.type === 'window' && !isFloorLength(opening)
    ? m.plan_pdf_window_size({ ...size, sill: cm(opening.sillHeight) })
    : m.plan_pdf_opening_size(size)
}
