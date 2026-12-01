// The pieces an item can be lined up with, the nearest first: the panel's list and the context
// menu's offer the same pieces in the same order.

type Placed = { id: string; x: number; y: number }

/** Every other item, ordered by the distance between centres (the plan's order where equal). */
export function nearestItems<T extends Placed>(
  items: ReadonlyArray<T>,
  item: Placed,
): ReadonlyArray<T> {
  const distance = (other: Placed) =>
    Math.hypot(other.x - item.x, other.y - item.y)
  return items
    .filter((other) => other.id !== item.id)
    .map((other, index) => ({ other, index, distance: distance(other) }))
    .sort((a, b) => a.distance - b.distance || a.index - b.index)
    .map((entry) => entry.other)
}
