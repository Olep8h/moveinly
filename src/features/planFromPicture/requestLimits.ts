// What S2's `POST /api/plan-drafts` takes (`src/server/planDrafts/limits.ts`): a tile of at most
// 4 Mi base64 characters, all five together at most 12 Mi. A detailed photo of a plan can pass
// that at the first JPEG quality; the tiles are then encoded again, a step lower. Pure.
import { MAX_TILE_CHARS, MAX_TILES_CHARS } from '#/server/planDrafts/limits'

export { MAX_TILE_CHARS, MAX_TILES_CHARS }

/** The JPEG qualities tried in turn; the first whose tiles fit is sent. */
export const JPEG_QUALITIES = [0.9, 0.8, 0.7, 0.6, 0.5] as const

/** Whether tiles of these base64 lengths fit the server's limits. */
export function fitsRequest(lengths: readonly number[]): boolean {
  return (
    lengths.every((length) => length <= MAX_TILE_CHARS) &&
    lengths.reduce((sum, length) => sum + length, 0) <= MAX_TILES_CHARS
  )
}
