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

/**
 * How far each side of an item is from the wall it faces: the nearest face of a room's wall or
 * of a free wall met going straight out from the middle of the item. Null where there is none.
 * An item that stands partly in a wall is 0 from the face it crosses.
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
  // Looked for from the middle, not from the side: the face a side has gone past is still
  // the wall that side is against.
  const before = (
    values: number[],
    middle: number,
    edge: number,
  ): Clearance | null => {
    const hits = values.filter((value) => value <= middle)
    if (hits.length === 0) return null
    const at = Math.round(Math.max(...hits))
    return { distance: Math.max(0, Math.round(edge - at)), at }
  }
  const after = (
    values: number[],
    middle: number,
    edge: number,
  ): Clearance | null => {
    const hits = values.filter((value) => value >= middle)
    if (hits.length === 0) return null
    const at = Math.round(Math.min(...hits))
    return { distance: Math.max(0, Math.round(at - edge)), at }
  }
  return {
    left: before(xs, item.x, box.minX),
    right: after(xs, item.x, box.maxX),
    top: before(ys, item.y, box.minY),
    bottom: after(ys, item.y, box.maxY),
  }
}

/** Where the middle of an item would be between the walls on two of its sides, less where it is; null without both walls. */
export function offCentre(
  plan: PlanDocument,
  item: Item,
  axis: 'x' | 'y',
): number | null {
  const around = clearances(plan, item)
  const box = boxOf(item)
  const [first, second, middle] =
    axis === 'x'
      ? [around.left, around.right, (box.minX + box.maxX) / 2]
      : [around.top, around.bottom, (box.minY + box.maxY) / 2]
  return first && second ? (first.at + second.at) / 2 - middle : null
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
  const box = boxOf(item)
  // From the face itself, not from the distance shown: an item partly in the wall comes out of it.
  const dx =
    side === 'left'
      ? clearance.at + distance - box.minX
      : side === 'right'
        ? clearance.at - distance - box.maxX
        : 0
  const dy =
    side === 'top'
      ? clearance.at + distance - box.minY
      : side === 'bottom'
        ? clearance.at - distance - box.maxY
        : 0
  return { x: Math.round(item.x + dx), y: Math.round(item.y + dy) }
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
  const off = offCentre(plan, item, axis)
  if (off === null) return null
  const shift = Math.round(off)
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
    const off = offCentre(plan, item, axis)
    if (first && second && off !== null && Math.abs(off) <= ON_LINE) {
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
