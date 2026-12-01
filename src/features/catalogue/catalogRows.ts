// The page's results as rows, one product each: when to ask for the next page (when the sixth
// row from the end is on screen).

/** The next page is asked for when this many rows from the end are on screen. */
const AHEAD = 6

/** True when the last row on screen is one of the last `AHEAD` and there are more. */
export function needsMore(input: {
  /** The last row on screen (-1: none). */
  lastRow: number
  count: number
  hasMore: boolean
}): boolean {
  const { lastRow, count, hasMore } = input
  if (!hasMore || lastRow < 0) return false
  return lastRow >= count - AHEAD
}
