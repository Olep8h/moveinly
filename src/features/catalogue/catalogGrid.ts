// The page's grid of cards: how many columns a width holds, the cards of a row, and when to ask
// for the next page (when the sixth card from the end is on screen).

/** The narrowest a card may be, and the gap between cards, in CSS pixels. */
export const MIN_CARD_PX = 260
export const GAP_PX = 20

/** The next page is asked for when this many cards from the end are on screen. */
const AHEAD = 6

export function columnsFor(width: number): number {
  return Math.max(1, Math.floor((width + GAP_PX) / (MIN_CARD_PX + GAP_PX)))
}

export function cardsOfRow<T>(
  cards: readonly T[],
  row: number,
  columns: number,
): T[] {
  return cards.slice(row * columns, (row + 1) * columns)
}

/** True when the last row on screen holds one of the last `AHEAD` cards and there are more. */
export function needsMore(input: {
  /** The last row on screen (-1: none). */
  lastRow: number
  columns: number
  count: number
  hasMore: boolean
}): boolean {
  const { lastRow, columns, count, hasMore } = input
  if (!hasMore || lastRow < 0) return false
  return (lastRow + 1) * columns - 1 >= count - AHEAD
}
