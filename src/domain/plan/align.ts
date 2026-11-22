// Placing furniture by what is around it: how far each side of an item is from the wall it
// faces, the commands that use that (centre between walls, against a wall, at a distance),
// lining an item up with another, and the lines that show an alignment.
import { boundingBox } from '../geometry/polygon'
import { itemPolygon } from '../geometry/items'
import { wallFaces } from './wallJoin'
import type { Point } from '../geometry/vec'
import type { Item, PlanDocument } from './schema'

export type Side = 'left' | 'right' | 'top' | 'bottom'

/** The wall an item faces on one side. */
export interface Clearance {
  /** From the item's side to the face of the wall, in millimetres. */
  distance: number
  /** Where that face is: its x for left and right, its y for top and bottom. */
  at: number
}

/** The box an item takes up on the plan, whatever way it is turned. */
function boxOf(item: Pick<Item, 'x' | 'y' | 'width' | 'depth' | 'rotation'>) {
  return (
    boundingBox(itemPolygon(item)) ?? {
      minX: item.x,
      maxX: item.x,
      minY: item.y,
      maxY: item.y,
    }
  )
}

/** A wall face just inside the item (it stands a hair into the wall) still counts as the wall it is against. */
const INSIDE = 1

/**
 * How far each side of an item is from the wall it faces: the nearest face of a room's wall or
 * of a free wall met going straight out from the middle of that side. Null where there is none.
 */
export function clearances(
  plan: PlanDocument,
  item: Item,
): Record<Side, Clearance | null> {
  const box = boxOf(item)
  const faces = wallFaces(plan)
  /** Where the faces cross the line `across` = `value` (a horizontal line for x, a vertical one for y). */
  const crossings = (along: 'x' | 'y', value: number): number[] => {
    const across = along === 'x' ? 'y' : 'x'
    return faces.flatMap(({ a, b }) => {
      const from = a[across]
      const to = b[across]
      if (from === to) return []
      const share = (value - from) / (to - from)
      return share < 0 || share > 1
        ? []
        : [a[along] + (b[along] - a[along]) * share]
    })
  }
  const xs = crossings('x', item.y)
  const ys = crossings('y', item.x)
  const before = (values: number[], edge: number): Clearance | null => {
    const hits = values.filter((value) => value <= edge + INSIDE)
    if (hits.length === 0) return null
    const at = Math.round(Math.max(...hits))
    return { distance: Math.max(0, Math.round(edge - at)), at }
  }
  const after = (values: number[], edge: number): Clearance | null => {
    const hits = values.filter((value) => value >= edge - INSIDE)
    if (hits.length === 0) return null
    const at = Math.round(Math.min(...hits))
    return { distance: Math.max(0, Math.round(at - edge)), at }
  }
  return {
    left: before(xs, box.minX),
    right: after(xs, box.maxX),
    top: before(ys, box.minY),
    bottom: after(ys, box.maxY),
  }
}

/** Where the centre of the item goes when its side is `distance` from the wall it faces; null without that wall. */
function atDistance(
  plan: PlanDocument,
  item: Item,
  side: Side,
  distance: number,
): Point | null {
  const clearance = clearances(plan, item)[side]
  if (!clearance) return null
  const change = clearance.distance - distance
  return {
    x: Math.round(
      item.x - (side === 'left' ? change : side === 'right' ? -change : 0),
    ),
    y: Math.round(
      item.y - (side === 'top' ? change : side === 'bottom' ? -change : 0),
    ),
  }
}

/** The item pushed against the wall on one side. Null when there is no wall that way. */
export function flushToWall(
  plan: PlanDocument,
  item: Item,
  side: Side,
): Point | null {
  return atDistance(plan, item, side, 0)
}

/** The item at an exact distance (whole millimetres, not negative) from the wall on one side. */
export function withWallOffset(
  plan: PlanDocument,
  item: Item,
  side: Side,
  distance: number,
): Point | null {
  if (!Number.isInteger(distance) || distance < 0) return null
  return atDistance(plan, item, side, distance)
}

/** The item in the middle between the walls on its left and right (`x`), or above and below it (`y`). */
export function centredBetweenWalls(
  plan: PlanDocument,
  item: Item,
  axis: 'x' | 'y',
): Point | null {
  const around = clearances(plan, item)
  const [first, second] =
    axis === 'x' ? [around.left, around.right] : [around.top, around.bottom]
  if (!first || !second) return null
  const shift = Math.round((second.distance - first.distance) / 2)
  return axis === 'x'
    ? { x: item.x + shift, y: item.y }
    : { x: item.x, y: item.y + shift }
}

export type AlignMode =
  'left' | 'centre-x' | 'right' | 'top' | 'centre-y' | 'bottom'

/** Where the centre of `item` goes so that its side (or middle) is on a line with that of `other`. */
export function alignedWith(item: Item, other: Item, mode: AlignMode): Point {
  const mine = boxOf(item)
  const theirs = boxOf(other)
  const middle = (box: typeof mine, axis: 'X' | 'Y') =>
    (box[`min${axis}`] + box[`max${axis}`]) / 2
  const dx =
    mode === 'left'
      ? theirs.minX - mine.minX
      : mode === 'right'
        ? theirs.maxX - mine.maxX
        : mode === 'centre-x'
          ? middle(theirs, 'X') - middle(mine, 'X')
          : 0
  const dy =
    mode === 'top'
      ? theirs.minY - mine.minY
      : mode === 'bottom'
        ? theirs.maxY - mine.maxY
        : mode === 'centre-y'
          ? middle(theirs, 'Y') - middle(mine, 'Y')
          : 0
  return { x: Math.round(item.x + dx), y: Math.round(item.y + dy) }
}

/** A line across the plan that shows an alignment: a vertical one at `at` for `x`, a horizontal one for `y`. */
export interface AlignmentGuide {
  axis: 'x' | 'y'
  at: number
  /** In the middle between two walls, or on a line with another item. */
  kind: 'between-walls' | 'item'
}

/** Two coordinates this close (millimetres) are on one line. */
const ON_LINE = 0.5

/**
 * The alignments an item is in where it stands: in the middle between the walls on two of its
 * sides, or with a side or the middle of another item. One line per axis at most: the middle
 * between walls first.
 */
export function alignmentGuides(
  plan: PlanDocument,
  item: Item,
): AlignmentGuide[] {
  const guides: AlignmentGuide[] = []
  const around = clearances(plan, item)
  const box = boxOf(item)
  const others = plan.items.filter((other) => other.id !== item.id).map(boxOf)
  for (const axis of ['x', 'y'] as const) {
    const [first, second] =
      axis === 'x' ? [around.left, around.right] : [around.top, around.bottom]
    if (first && second && Math.abs(first.distance - second.distance) <= 1) {
      guides.push({
        axis,
        at: Math.round((first.at + second.at) / 2),
        kind: 'between-walls',
      })
      continue
    }
    const upper = axis === 'x' ? 'X' : 'Y'
    const lines = (of: typeof box) => [
      of[`min${upper}`],
      (of[`min${upper}`] + of[`max${upper}`]) / 2,
      of[`max${upper}`],
    ]
    const mine = lines(box)
    // A side with a side, a middle with a middle: the same line of both.
    const shared = others
      .flatMap((other) =>
        lines(other).filter(
          (line, index) => Math.abs(line - mine[index]) <= ON_LINE,
        ),
      )
      .at(0)
    if (shared !== undefined)
      guides.push({ axis, at: Math.round(shared), kind: 'item' })
  }
  return guides
}
