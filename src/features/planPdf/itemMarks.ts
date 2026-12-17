import { footprintContainsPoint, vec } from '#/domain'
import { itemsInDrawOrder } from '#/features/editor/canvas/roomView'
import type { Item, Point } from '#/domain'

/** Places looked at across an item and along it. */
const GRID = [0, -0.2, 0.2, -0.4, 0.4]

/**
 * Where an item's number goes, in plan millimetres: its middle, or, when something drawn over it
 * covers that (a coffee table on a rug), the nearest place of its own that can be seen.
 */
export function itemMarkPoints(items: ReadonlyArray<Item>): Point[] {
  const order = itemsInDrawOrder(items)
  return items.map((item) => {
    const middle = { x: item.x, y: item.y }
    const above = order.slice(order.indexOf(item) + 1)
    const turn = (item.rotation * Math.PI) / 180
    const places = GRID.flatMap((along) =>
      GRID.map((across) => {
        const dx = along * item.width
        const dy = across * item.depth
        return {
          x: item.x + dx * Math.cos(turn) - dy * Math.sin(turn),
          y: item.y + dx * Math.sin(turn) + dy * Math.cos(turn),
        }
      }),
    ).sort((a, b) => vec.distance(a, middle) - vec.distance(b, middle))
    return (
      places.find(
        (place) =>
          footprintContainsPoint(item, place) &&
          !above.some((other) => footprintContainsPoint(other, place)),
      ) ?? middle
    )
  })
}
