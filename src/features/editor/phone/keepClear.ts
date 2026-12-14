// How far to pan the plan so that a selected piece is not under a sheet or a panel: the piece's
// box and the part of the canvas left free, both in canvas pixels. Pure, so it is tested alone.

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Room left between the piece and the edge of the free part, where there is room for it. */
export const CLEAR_MARGIN_PX = 16

/**
 * On a phone the selected thing keeps this far from the sheet and the edges, so what stands around
 * it is seen too (owner's review, 2026-12-13: at 16 px it stood right at the sheet's edge).
 */
export const PHONE_CLEAR_MARGIN_PX = 56

/** The line of guidance over the top of a phone's plan (`PhoneHint`): nothing is brought under it. */
export const PHONE_HINT_PX = 44

/** Along one axis: the shift that brings [start, end] inside [from, to] with the margin. */
function shiftInto(
  start: number,
  end: number,
  from: number,
  to: number,
  wanted: number,
) {
  const margin = Math.min(wanted, Math.max(0, (to - from - (end - start)) / 2))
  // Larger than the free part: its middle goes to the free part's middle.
  if (end - start > to - from) return (from + to) / 2 - (start + end) / 2
  if (start < from + margin) return from + margin - start
  if (end > to - margin) return to - margin - end
  return 0
}

/**
 * The pan (to add to the view's offset) that shows `piece` whole inside `free`; zero when it
 * already is, or when no part of the canvas is free.
 */
export function panToKeepClear(
  piece: Box,
  free: Box,
  margin = CLEAR_MARGIN_PX,
): { dx: number; dy: number } {
  if (free.width <= 0 || free.height <= 0) return { dx: 0, dy: 0 }
  return {
    dx: shiftInto(
      piece.x,
      piece.x + piece.width,
      free.x,
      free.x + free.width,
      margin,
    ),
    dy: shiftInto(
      piece.y,
      piece.y + piece.height,
      free.y,
      free.y + free.height,
      margin,
    ),
  }
}

/**
 * The pan when a thing has just been selected, or its sheet has changed its height: when it stands
 * too near the sheet or the top, to the middle of the free part's height; sideways only as far as
 * it must, so the plan does not swing from side to side with every tap.
 */
export function panToMiddle(
  piece: Box,
  free: Box,
  margin = CLEAR_MARGIN_PX,
): { dx: number; dy: number } {
  const { dx, dy } = panToKeepClear(piece, free, margin)
  return {
    dx,
    dy: dy === 0 ? 0 : free.y + free.height / 2 - (piece.y + piece.height / 2),
  }
}

/** The part of a canvas `width` × `height` that a sheet docked at its bottom or its right leaves free. */
export function freeBeside(
  canvas: { width: number; height: number },
  sheet: { placement: 'bottom' | 'side'; size: number },
): Box {
  return sheet.placement === 'bottom'
    ? { x: 0, y: 0, width: canvas.width, height: canvas.height - sheet.size }
    : { x: 0, y: 0, width: canvas.width - sheet.size, height: canvas.height }
}

/** The free part of a phone's plan: beside the sheet and under the line of guidance. */
export function phoneFree(
  canvas: { width: number; height: number },
  sheet: { placement: 'bottom' | 'side'; size: number },
): Box {
  const free = freeBeside(canvas, sheet)
  return { ...free, y: PHONE_HINT_PX, height: free.height - PHONE_HINT_PX }
}

/**
 * Where a phone's sheet docks: at the bottom, or at the right side when the plan's area is wider
 * than tall (a phone held sideways), where a sheet at the bottom would leave a strip of plan.
 */
export function sheetPlacement(canvas: {
  width: number
  height: number
}): 'bottom' | 'side' {
  return canvas.width > canvas.height ? 'side' : 'bottom'
}
