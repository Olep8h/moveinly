// The handles of a selected item or column, as geometry: where each is, and what a drag or an
// arrow key on it means for the item.
import { m } from '#/paraglide/messages'
import { ITEM_ROTATION_STEP_DEG } from '../state/constants'
import type { Footprint, Point, ResizeHandle } from '#/domain'

/**
 * A side shorter than this on screen has no handle in its middle: the corner handles would crowd
 * it. Half of it is 24 px, so the small handles stay 24 px apart (WCAG 2.5.8, target spacing).
 */
const MIN_SIDE_FOR_HANDLE_PX = 48

/** The eight places an item can be resized from, in its own axes (x along the width, y from back to front). */
export const RESIZE_HANDLES: ReadonlyArray<
  ResizeHandle & { label: () => string }
> = [
  { x: -1, y: -1, label: m.editor_side_back_left },
  { x: 0, y: -1, label: m.editor_side_back },
  { x: 1, y: -1, label: m.editor_side_back_right },
  { x: 1, y: 0, label: m.editor_side_right },
  { x: 1, y: 1, label: m.editor_side_front_right },
  { x: 0, y: 1, label: m.editor_side_front },
  { x: -1, y: 1, label: m.editor_side_front_left },
  { x: -1, y: 0, label: m.editor_side_left },
]

/** Where a resize handle of an item is on the plan. */
export function handlePoint(item: Footprint, handle: ResizeHandle): Point {
  const angle = (item.rotation * Math.PI) / 180
  const local = {
    x: (handle.x * item.width) / 2,
    y: (handle.y * item.depth) / 2,
  }
  return {
    x: item.x + local.x * Math.cos(angle) - local.y * Math.sin(angle),
    y: item.y + local.x * Math.sin(angle) + local.y * Math.cos(angle),
  }
}

/** True when a handle has room on screen: a side handle needs space between the two corner handles. */
export function isHandleShown(
  item: Footprint,
  handle: ResizeHandle,
  scale: number,
): boolean {
  const side =
    handle.x === 0 ? item.width : handle.y === 0 ? item.depth : Infinity
  return side * scale >= MIN_SIDE_FOR_HANDLE_PX
}

/**
 * Where a handle goes when an arrow key pushes it by `step` millimetres: along the item's own
 * side nearest to that arrow, by a whole step whatever the rotation.
 */
export function nudgedHandlePoint(
  item: Footprint,
  handle: ResizeHandle,
  arrow: Point,
  step: number,
): Point {
  const turn = (item.rotation * Math.PI) / 180
  const alongWidth = arrow.x * Math.cos(turn) + arrow.y * Math.sin(turn)
  const alongDepth = -arrow.x * Math.sin(turn) + arrow.y * Math.cos(turn)
  const local =
    Math.abs(alongWidth) >= Math.abs(alongDepth)
      ? { x: Math.sign(alongWidth) * step, y: 0 }
      : { x: 0, y: Math.sign(alongDepth) * step }
  const from = handlePoint(item, handle)
  return {
    x: from.x + local.x * Math.cos(turn) - local.y * Math.sin(turn),
    y: from.y + local.x * Math.sin(turn) + local.y * Math.cos(turn),
  }
}

/**
 * The rotation that turns the back of an item towards a point (both in screen pixels), in
 * degrees: whole steps of fifteen, or whole degrees with snapping off. Null when the point is
 * the item's own centre.
 */
export function rotationTowards(
  centre: Point,
  point: Point,
  snapOff: boolean,
): number | null {
  const dx = point.x - centre.x
  const dy = point.y - centre.y
  if (dx === 0 && dy === 0) return null
  const degrees = (Math.atan2(dx, -dy) * 180) / Math.PI
  return snapOff
    ? Math.round(degrees)
    : Math.round(degrees / ITEM_ROTATION_STEP_DEG) * ITEM_ROTATION_STEP_DEG
}
