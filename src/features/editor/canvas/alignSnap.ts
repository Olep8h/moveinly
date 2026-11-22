// While a piece of furniture is dragged: the pull towards the middle between two walls and the
// middle of another piece, on top of the ordinary snapping of its corners.
import { boundingBox, clearances, itemPolygon } from '#/domain'
import type { Item, PlanDocument, Point } from '#/domain'

/**
 * How much further to move an item that is about to be put at `item`'s place, so that its
 * middle comes to the middle between the walls on two of its sides, or to the middle of
 * another item, when either is within `tolerance` millimetres. Zero on an axis with neither.
 */
export function middleSnap(
  plan: PlanDocument,
  item: Item,
  tolerance: number,
): Point {
  const around = clearances(plan, item)
  const box = boundingBox(itemPolygon(item))
  const middle = box
    ? { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 }
    : { x: item.x, y: item.y }
  const others = plan.items
    .filter((other) => other.id !== item.id)
    .flatMap((other) => {
      const of = boundingBox(itemPolygon(other))
      return of
        ? [{ x: (of.minX + of.maxX) / 2, y: (of.minY + of.maxY) / 2 }]
        : []
    })
  const pull = (axis: 'x' | 'y'): number => {
    const [first, second] =
      axis === 'x' ? [around.left, around.right] : [around.top, around.bottom]
    const candidates = [
      ...(first && second ? [(second.distance - first.distance) / 2] : []),
      ...others.map((other) => other[axis] - middle[axis]),
    ].filter((offset) => Math.abs(offset) <= tolerance)
    return candidates.sort((a, b) => Math.abs(a) - Math.abs(b)).at(0) ?? 0
  }
  return { x: Math.round(pull('x')), y: Math.round(pull('y')) }
}
