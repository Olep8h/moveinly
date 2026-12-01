// The pieces an item can be lined up with, the nearest first: the panel's list and the context
// menu's offer the same pieces in the same order.

type Placed = { id: string; x: number; y: number }

/** How many pieces the context menu offers to line up with: a long menu is not read. */
export const MENU_LINE_UP_LIMIT = 10

/**
 * The other items, ordered by the distance between centres (the plan's order where equal);
 * at most `limit` of them, the nearest.
 */
export function nearestItems<T extends Placed>(
  items: ReadonlyArray<T>,
  item: Placed,
  limit = Infinity,
): ReadonlyArray<T> {
  const distance = (other: Placed) =>
    Math.hypot(other.x - item.x, other.y - item.y)
  return items
    .filter((other) => other.id !== item.id)
    .map((other, index) => ({ other, index, distance: distance(other) }))
    .sort((a, b) => a.distance - b.distance || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.other)
}
