/** The fewest rows a list shows while it loads (owner, 2026-12-02). */
export const MIN_SKELETON_ROWS = 8
/** A cap for an absurdly tall window: no screen shows more rows than this. */
const MAX_SKELETON_ROWS = 40

/**
 * How many skeleton rows fill the window: as many as its height holds, the last one cut off,
 * never fewer than `MIN_SKELETON_ROWS`. `viewportPx` is null where the window is not known
 * (the server, the render that hydrates).
 */
export function skeletonRowCount(
  viewportPx: number | null,
  rowPx: number,
): number {
  if (viewportPx === null) return MIN_SKELETON_ROWS
  const rows = Math.ceil(viewportPx / rowPx)
  return Math.min(MAX_SKELETON_ROWS, Math.max(MIN_SKELETON_ROWS, rows))
}
