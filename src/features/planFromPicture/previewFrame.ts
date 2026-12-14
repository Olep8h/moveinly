// What part of the sheet the result step shows: by default the draft framed with a margin (on a
// booklet page the plan is small among titles and tables), then zoomed and moved by the person.
// In the sheet's pixels. Pure.
import type { Point } from '#/domain'
import type { DraftShapes } from './draftView'
import type { Size } from './tiles'

/** A part of the sheet, as an SVG `viewBox`. */
export interface ViewBox {
  x: number
  y: number
  width: number
  height: number
}

/** The frame is never narrower than a square, nor wider than twice its height. */
export const MIN_ASPECT = 1
export const MAX_ASPECT = 2
/** Zoomed in, the view is at most this many times smaller than the default frame. */
export const MAX_ZOOM = 8
/** Zoomed out, the whole sheet with this much room around it. */
export const ZOOM_OUT_ROOM = 1.1
/** One press of a zoom button or key. */
export const ZOOM_STEP = 1.5
/** The margin around the draft: a metre, or this share of the draft's larger side. */
const MARGIN_MM = 1000
const MARGIN_SHARE = 0.1

export const viewBoxAttr = (view: ViewBox) =>
  `${view.x} ${view.y} ${view.width} ${view.height}`

const wholeSheet = (sheet: Size): ViewBox => ({
  x: 0,
  y: 0,
  width: sheet.width,
  height: sheet.height,
})

/** Everything drawn of the draft (floors, walls, openings); null when nothing is. */
export function draftBounds(shapes: DraftShapes): ViewBox | null {
  const points: Point[] = [
    ...shapes.rooms.flatMap((room) => [...room.floor, ...room.walls.flat()]),
    ...shapes.openings.flatMap((opening) => [opening.a, opening.b]),
  ]
  if (points.length === 0) return null
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

/** Moves a span of `size` starting at `start` onto [0, length], centred when it is longer. */
function intoSheet(start: number, size: number, length: number): number {
  if (size >= length) return (length - size) / 2
  return Math.min(length - size, Math.max(0, start))
}

/**
 * The view the result step opens with: the draft's outline with a margin of a metre (by
 * `mmPerPixel`, when the scale is known) or a tenth of its larger side, whichever is more, kept
 * on the sheet, then widened or heightened about its middle to between `MIN_ASPECT` and
 * `MAX_ASPECT`, so the figure is never very tall or very flat. The whole sheet without a draft.
 */
export function defaultFrame(
  sheet: Size,
  shapes: DraftShapes | null,
  mmPerPixel: number | null,
): ViewBox {
  const box = shapes ? draftBounds(shapes) : null
  if (!box) return wholeSheet(sheet)
  const margin = Math.max(
    mmPerPixel && mmPerPixel > 0 ? MARGIN_MM / mmPerPixel : 0,
    MARGIN_SHARE * Math.max(box.width, box.height),
    1,
  )
  const left = Math.max(0, box.x - margin)
  const top = Math.max(0, box.y - margin)
  const right = Math.min(sheet.width, box.x + box.width + margin)
  const bottom = Math.min(sheet.height, box.y + box.height + margin)
  let width = Math.max(1, right - left)
  let height = Math.max(1, bottom - top)
  const aspect = Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, width / height))
  if (width / height < aspect) width = height * aspect
  else height = width / aspect
  const cx = (left + right) / 2
  const cy = (top + bottom) / 2
  return {
    x: intoSheet(cx - width / 2, width, sheet.width),
    y: intoSheet(cy - height / 2, height, sheet.height),
    width,
    height,
  }
}

/** How wide the view may be: from `MAX_ZOOM` times inside the frame to the whole sheet and a bit. */
export function viewLimits(
  sheet: Size,
  frame: ViewBox,
): { minWidth: number; maxWidth: number } {
  const aspect = frame.width / frame.height
  const whole = Math.max(sheet.width, sheet.height * aspect) * ZOOM_OUT_ROOM
  return {
    minWidth: frame.width / MAX_ZOOM,
    maxWidth: Math.max(whole, frame.width),
  }
}

/** The view kept with its middle on the sheet. */
export function keepOnSheet(view: ViewBox, sheet: Size): ViewBox {
  const cx = Math.min(sheet.width, Math.max(0, view.x + view.width / 2))
  const cy = Math.min(sheet.height, Math.max(0, view.y + view.height / 2))
  return { ...view, x: cx - view.width / 2, y: cy - view.height / 2 }
}

/**
 * The view zoomed by `factor` (above 1: in) about `at`, which stays where it is on the screen;
 * within `limits`, its shape kept.
 */
export function zoomView(
  view: ViewBox,
  factor: number,
  at: Point,
  limits: { minWidth: number; maxWidth: number },
  sheet: Size,
): ViewBox {
  if (!(factor > 0)) return view
  const width = Math.min(
    limits.maxWidth,
    Math.max(limits.minWidth, view.width / factor),
  )
  const ratio = width / view.width
  return keepOnSheet(
    {
      x: at.x - (at.x - view.x) * ratio,
      y: at.y - (at.y - view.y) * ratio,
      width,
      height: view.height * ratio,
    },
    sheet,
  )
}

/** The view moved by `dx`, `dy` sheet pixels (the picture goes the other way). */
export function panView(
  view: ViewBox,
  dx: number,
  dy: number,
  sheet: Size,
): ViewBox {
  return keepOnSheet({ ...view, x: view.x + dx, y: view.y + dy }, sheet)
}

export const viewMiddle = (view: ViewBox): Point => ({
  x: view.x + view.width / 2,
  y: view.y + view.height / 2,
})

/** The view moved to have the middle of `a` and `b` in its own middle, unless both are in it already. */
export function revealInView(
  view: ViewBox,
  a: Point,
  b: Point,
  sheet: Size,
): ViewBox {
  const isSeen = (p: Point) =>
    p.x >= view.x &&
    p.x <= view.x + view.width &&
    p.y >= view.y &&
    p.y <= view.y + view.height
  if (isSeen(a) && isSeen(b)) return view
  const at = viewMiddle(view)
  return panView(view, (a.x + b.x) / 2 - at.x, (a.y + b.y) / 2 - at.y, sheet)
}

/** Where the element's box shows the view (`preserveAspectRatio` "xMidYMid meet"). */
export interface ElementBox {
  left: number
  top: number
  width: number
  height: number
}

/** Screen pixels per sheet pixel in the element. */
export function pixelsPerUnit(element: ElementBox, view: ViewBox): number {
  return Math.min(element.width / view.width, element.height / view.height)
}

/** The sheet point under a point of the screen. */
export function clientToSheet(
  element: ElementBox,
  view: ViewBox,
  client: Point,
): Point {
  const scale = pixelsPerUnit(element, view)
  const offsetX = (element.width - view.width * scale) / 2
  const offsetY = (element.height - view.height * scale) / 2
  return {
    x: view.x + (client.x - element.left - offsetX) / scale,
    y: view.y + (client.y - element.top - offsetY) / scale,
  }
}

/** The view after a key, or null for a key that does nothing here. */
export function viewForKey(
  view: ViewBox,
  key: string,
  frame: ViewBox,
  limits: { minWidth: number; maxWidth: number },
  sheet: Size,
): ViewBox | null {
  const stepX = view.width / 10
  const stepY = view.height / 10
  switch (key) {
    case 'ArrowLeft':
      return panView(view, -stepX, 0, sheet)
    case 'ArrowRight':
      return panView(view, stepX, 0, sheet)
    case 'ArrowUp':
      return panView(view, 0, -stepY, sheet)
    case 'ArrowDown':
      return panView(view, 0, stepY, sheet)
    case '+':
    case '=':
      return zoomView(view, ZOOM_STEP, viewMiddle(view), limits, sheet)
    case '-':
    case '_':
      return zoomView(view, 1 / ZOOM_STEP, viewMiddle(view), limits, sheet)
    case '0':
      return frame
    default:
      return null
  }
}

/** A wheel's turn as a zoom factor: about 10 % per notch of a mouse, smooth on a touchpad. */
export function wheelFactor(deltaY: number, deltaMode: number): number {
  const pixels =
    deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY
  const clamped = Math.max(-200, Math.min(200, pixels))
  return Math.exp(-clamped * 0.002)
}
