// Where the plan is on screen: the app's own viewport (pixels per millimetre and an offset), fitted
// to a box of the frame, and the way from one view to another.
import type { Viewport } from '#/domain'
import type { Box } from './frame'

export interface MmBox {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** The viewport that shows `area` as large as fits in `box`, centred in it. */
export function fitViewport(area: MmBox, box: Box): Viewport {
  const width = area.maxX - area.minX
  const height = area.maxY - area.minY
  const scale = Math.min(box.width / width, box.height / height)
  return {
    scale,
    offsetX: box.x + (box.width - width * scale) / 2 - area.minX * scale,
    offsetY: box.y + (box.height - height * scale) / 2 - area.minY * scale,
  }
}

/** The plan point in the middle of a box of the frame, in a viewport. */
function middleIn(viewport: Viewport, box: Box) {
  return {
    x: (box.x + box.width / 2 - viewport.offsetX) / viewport.scale,
    y: (box.y + box.height / 2 - viewport.offsetY) / viewport.scale,
  }
}

/**
 * The view `share` of the way from one viewport to another, as a camera would move: the scale
 * changes evenly in steps of zoom (geometrically), and the point in the middle of `box` moves
 * on a straight line.
 */
export function viewBetween(
  from: Viewport,
  to: Viewport,
  share: number,
  box: Box,
): Viewport {
  const scale = from.scale * Math.pow(to.scale / from.scale, share)
  const a = middleIn(from, box)
  const b = middleIn(to, box)
  const middle = { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share }
  return {
    scale,
    offsetX: box.x + box.width / 2 - middle.x * scale,
    offsetY: box.y + box.height / 2 - middle.y * scale,
  }
}
