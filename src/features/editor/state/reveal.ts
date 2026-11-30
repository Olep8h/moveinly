// Bringing something on the plan into view when a panel covers part of the canvas.

/** A box on the canvas, in screen pixels. */
export interface PixelBox {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** The part of the canvas that is seen, in its own pixels. */
export interface VisibleArea {
  left: number
  top: number
  right: number
  bottom: number
}

/** Room left between the box and the edge of what is seen. */
const MARGIN_PX = 24

/** The pan along one axis that brings [min, max] into [low, high]; the low side wins when it cannot fit. */
function shift(min: number, max: number, low: number, high: number): number {
  const from = low + MARGIN_PX
  const to = high - MARGIN_PX
  if (max - min > to - from || min < from) return min < from ? from - min : 0
  return max > to ? to - max : 0
}

/** How far to pan the view (screen pixels) so that the box is seen; zero when it already is. */
export function revealDelta(
  box: PixelBox,
  visible: VisibleArea,
): { dx: number; dy: number } {
  return {
    dx: shift(box.minX, box.maxX, visible.left, visible.right),
    dy: shift(box.minY, box.maxY, visible.top, visible.bottom),
  }
}
