// The browser's request for a draft (`POST /api/plan-drafts`): the whole sheet and its four
// enlarged quarters, each as base64 the browser made, placed on the sheet in its pixels. Only the
// start of each tile is decoded (its type and size); the rest is passed on as it came.
import { z } from 'zod'
import { imageSizeOfBase64 } from './imageSize'
import {
  DRAFT_LOCALES,
  MAX_PICTURE_SIDE,
  MAX_TILE_CHARS,
  MAX_TILES_CHARS,
  TILE_MEDIA_TYPES,
  TILE_ROLES,
} from './limits'
import type { DraftLocale, TileMediaType, TileRole } from './limits'

const side = z.number().int().min(1).max(MAX_PICTURE_SIDE)
const offset = z.number().int().min(0).max(MAX_PICTURE_SIDE)
/** Base64 as `btoa` makes it: no line breaks, padded to a multiple of four. */
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/

const tileSchema = z.strictObject({
  role: z.enum(TILE_ROLES),
  mediaType: z.enum(TILE_MEDIA_TYPES),
  data: z
    .string()
    .min(16)
    .max(MAX_TILE_CHARS)
    .refine((data) => data.length % 4 === 0 && BASE64.test(data)),
  x: offset,
  y: offset,
  width: side,
  height: side,
})

const requestSchema = z.strictObject({
  tiles: z.array(tileSchema).length(TILE_ROLES.length),
  width: side,
  height: side,
  /** The interface's language, for the model's notes; English when not said. */
  locale: z.enum(DRAFT_LOCALES).optional(),
})

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface DraftTile {
  role: TileRole
  mediaType: TileMediaType
  data: string
  /** Where the tile lies on the whole sheet, in its pixels. */
  rect: Rect
  /** The tile's own size in pixels (a quarter is shown larger). */
  shown: { width: number; height: number }
}

/** A checked request: the sheet's size, the five tiles (the whole sheet first) and the notes' language. */
export interface DraftInput {
  width: number
  height: number
  tiles: DraftTile[]
  locale: DraftLocale
}

/** The request, checked; null when anything in it is not as it must be. */
export function readDraftRequest(value: unknown): DraftInput | null {
  const parsed = requestSchema.safeParse(value)
  if (!parsed.success) return null
  const { width, height } = parsed.data
  const total = parsed.data.tiles.reduce((sum, t) => sum + t.data.length, 0)
  if (total > MAX_TILES_CHARS) return null
  const tiles: DraftTile[] = []
  for (const role of TILE_ROLES) {
    const matching = parsed.data.tiles.filter((t) => t.role === role)
    const tile = matching.at(0)
    if (tile === undefined || matching.length > 1) return null
    const rect = {
      x: tile.x,
      y: tile.y,
      width: tile.width,
      height: tile.height,
    }
    if (rect.x + rect.width > width || rect.y + rect.height > height)
      return null
    const size = imageSizeOfBase64(tile.data)
    if (size === null || size.type !== tile.mediaType) return null
    if (size.width > MAX_PICTURE_SIDE || size.height > MAX_PICTURE_SIDE)
      return null
    // Picture 1 is the frame of every coordinate: it is the sheet, exactly.
    if (
      role === 'whole' &&
      (rect.x !== 0 ||
        rect.y !== 0 ||
        rect.width !== width ||
        rect.height !== height ||
        size.width !== width ||
        size.height !== height)
    )
      return null
    tiles.push({
      role,
      mediaType: tile.mediaType,
      data: tile.data,
      rect,
      shown: { width: size.width, height: size.height },
    })
  }
  return { width, height, tiles, locale: parsed.data.locale ?? 'en' }
}
