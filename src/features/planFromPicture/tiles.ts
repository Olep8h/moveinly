// What the browser sends to read a plan: the whole sheet and four enlarged quarters (the variant
// the measurement chose, `scripts/measure/plans/tiles.ts`; its math is ported here, the script
// stays as it is). Every picture is scaled to the model's own limit for one picture, with no cap
// on enlarging. The whole sheet as sent is the frame of the answer: the model's pixels are its
// pixels, and the plan image under the draft is that same picture. Pure.

import { TILE_ROLES } from '#/server/planDrafts/limits'
import type { TileRole } from '#/server/planDrafts/limits'

/** The model's limits for one picture: the long edge and the area. */
export const MODEL_MAX_EDGE = 2576
export const MODEL_MAX_PIXELS = 3_750_000
/** Each quarter is this share of the side, so neighbours overlap by a tenth of the sheet. */
export const QUARTER_SHARE = 0.55

// The roles and their order are the server's (S2).
export { TILE_ROLES }
export type { TileRole }

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Size {
  width: number
  height: number
}

/** How much a picture of this size is scaled to just fit the model's limits (above or below 1). */
export function fitFactor(size: Size): number {
  return Math.min(
    MODEL_MAX_EDGE / Math.max(size.width, size.height),
    Math.sqrt(MODEL_MAX_PIXELS / (size.width * size.height)) * 0.999,
  )
}

/** The whole sheet as it is sent: the prepared picture scaled to the model's limits. */
export function sheetSizeOf(prepared: Size): Size {
  const factor = fitFactor(prepared)
  return {
    width: Math.max(1, Math.floor(prepared.width * factor)),
    height: Math.max(1, Math.floor(prepared.height * factor)),
  }
}

/** The four quarters of a sheet, in its pixels: top-left, top-right, bottom-left, bottom-right. */
export function quarterRects(sheet: Size): Rect[] {
  const w = Math.round(sheet.width * QUARTER_SHARE)
  const h = Math.round(sheet.height * QUARTER_SHARE)
  return [
    { x: 0, y: 0, width: w, height: h },
    { x: sheet.width - w, y: 0, width: w, height: h },
    { x: 0, y: sheet.height - h, width: w, height: h },
    { x: sheet.width - w, y: sheet.height - h, width: w, height: h },
  ]
}

/** How much a quarter is enlarged: up to the model's limits, never smaller, no cap. */
export function quarterFactor(rect: Rect): number {
  return Math.max(1, fitFactor(rect))
}

export interface TileSpec {
  role: TileRole
  /** Where the tile lies on the whole sheet, in the sheet's pixels. */
  rect: Rect
  /** The tile's own size as sent. */
  width: number
  height: number
}

/** The sheet's size and the five tiles to cut from a prepared picture of this size. */
export function tilePlan(prepared: Size): { sheet: Size; tiles: TileSpec[] } {
  const sheet = sheetSizeOf(prepared)
  const whole: TileSpec = {
    role: 'whole',
    rect: { x: 0, y: 0, ...sheet },
    ...sheet,
  }
  const quarters = quarterRects(sheet).map((rect, i): TileSpec => {
    const factor = quarterFactor(rect)
    return {
      role: TILE_ROLES[i + 1],
      rect,
      width: Math.max(1, Math.floor(rect.width * factor)),
      height: Math.max(1, Math.floor(rect.height * factor)),
    }
  })
  return { sheet, tiles: [whole, ...quarters] }
}

/** The part of the prepared picture a tile shows (a sheet rect in the prepared picture's pixels). */
export function sourceRectOf(rect: Rect, sheet: Size, prepared: Size): Rect {
  const sx = prepared.width / sheet.width
  const sy = prepared.height / sheet.height
  return {
    x: rect.x * sx,
    y: rect.y * sy,
    width: rect.width * sx,
    height: rect.height * sy,
  }
}
