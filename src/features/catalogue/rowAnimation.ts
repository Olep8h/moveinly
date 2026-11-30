// Whether a product row comes in with the stagger. Only the first page of a result set the panel
// has not played yet: never a following page of the same set, never a row that the virtual list
// mounts again while scrolling a set already played.

export interface RowAnimationInput {
  /** The result set the row belongs to: the query's key without the cursor. */
  resultKey: string
  /** The set whose rows have already come in; null before any. */
  playedKey: string | null
  /** The page the row came with, from 0. */
  pageIndex: number
}

export function shouldAnimateRows(input: RowAnimationInput): boolean {
  return input.resultKey !== input.playedKey && input.pageIndex === 0
}
