// How much room an item's place has: how far each side of it can move out before it runs into
// a wall, other furniture, a door's swing or a window. See
// docs/superpowers/specs/2026-11-25-free-space-design.md.
import { convexPolygonsOverlap, footprintParts } from '../geometry/items'
import { boundingBox, clipConvex, convexHull } from '../geometry/polygon'
import { candidateOf, itemFrame, limitsAround } from './freeSpaceLimits'
import type { FreeSide, Limit, LimitKind } from './freeSpaceLimits'
import type { Point } from '../geometry/vec'
import type { Item, PlanDocument } from './schema'

export type { FreeSide, LimitKind } from './freeSpaceLimits'

/** Reach beyond this (millimetres) counts as no limit: no room of an apartment is this large. */
export const MAX_REACH = 10_000
/** A side this close (millimetres) to what stops it, or closer, is against it. */
export const ANCHOR_GAP = 10

const SIDES: readonly FreeSide[] = ['left', 'right', 'back', 'front']
const KINDS: readonly LimitKind[] = ['building', 'item', 'door', 'window']

export interface FreeSpace {
  /** How far (whole mm, rounded down) each side can move out with the other three staying; null when nothing stops it within MAX_REACH. */
  reach: Record<FreeSide, number | null>
  /** width + left + right; null when either side has no limit. */
  maxWidth: number | null
  /** depth + back + front; null when either has no limit. */
  maxDepth: number | null
  /** The height the room was measured for. */
  height: number
  /** Kinds of limit the item's own place already breaks. Empty when the place is free. */
  conflicts: LimitKind[]
}

/** The measure of a place, with the line in the item's frame each side that is against something meets. */
export interface PlaceMeasure extends FreeSpace {
  contact: Record<FreeSide, number | null>
}

/** Which way a side moves out, in the item's frame. */
const OUTWARD: Record<FreeSide, { x: number; y: number }> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  back: { x: 0, y: -1 },
  front: { x: 0, y: 1 },
}

/** The candidate with one side moved out by `by` millimetres, the other three where they were. */
function grown(base: Item, side: FreeSide, by: number): Item {
  const isAcross = side === 'left' || side === 'right'
  const centre = itemFrame(base).toPlan({
    x: (OUTWARD[side].x * by) / 2,
    y: (OUTWARD[side].y * by) / 2,
  })
  return {
    ...candidateOf(base, {
      width: base.width + (isAcross ? by : 0),
      depth: base.depth + (isAcross ? 0 : by),
      height: base.height,
    }),
    ...centre,
  }
}

/**
 * What a side sweeps as it moves out, worked out once for all the limits it is tested against
 * (it does not depend on them): for a growth `by`, each part of the candidate as the hull of where
 * it started and where it ends, and the candidate as its whole box (whether a limit stops it, by
 * height and kind, wherever they meet). Its corners move in a straight line as the side moves out,
 * so every size in between lies inside the hull. The arm of a U or the edge of an ellipse can pass
 * a thing and leave it behind; this still counts the meeting.
 */
interface Sweep {
  hulls: (by: number) => Point[][]
  box: (by: number) => Item
}

/** The sweep of one side of `base`: each growth is worked out once, when first asked for. */
function sweepOf(base: Item, side: FreeSide): Sweep {
  const start = footprintParts(base)
  const hulls = new Map<number, Point[][]>()
  const boxes = new Map<number, Item>()
  return {
    hulls: (by) => {
      let known = hulls.get(by)
      if (!known) {
        known = footprintParts(grown(base, side, by)).map((part, index) =>
          convexHull([...(start[index] ?? []), ...part]),
        )
        hulls.set(by, known)
      }
      return known
    },
    box: (by) => {
      let known = boxes.get(by)
      if (!known) {
        known = { ...grown(base, side, by), shape: { kind: 'rect' } }
        boxes.set(by, known)
      }
      return known
    },
  }
}

/** True when the candidate, on its way from the item's size out to `by`, has met one of the pieces. */
const sweptMeets = (sweep: Sweep, by: number, pieces: Point[][]): boolean =>
  sweep
    .hulls(by)
    .some((swept) =>
      pieces.some((piece) => convexPolygonsOverlap(swept, piece)),
    )

/**
 * The smallest whole number in [from, to] for which `test` holds, given it holds at `to` and, once it
 * holds, holds after. Null as soon as the answer is known to be above `cap`: the steps are the
 * ones without a cap, stopped early (the lower end only rises, and the answer is where it ends).
 */
function firstTrue(
  from: number,
  to: number,
  test: (n: number) => boolean,
  cap = to,
): number | null {
  let low = from
  let high = to
  while (low < high) {
    if (low > cap) return null
    const middle = Math.floor((low + high) / 2)
    if (test(middle)) high = middle
    else low = middle + 1
  }
  return low > cap ? null : low
}

/**
 * The first growth (whole mm, 1 to MAX_REACH) at which the limit stops the side, or null; with a
 * `cap`, null also when that growth is above it. What the side sweeps only grows as it moves
 * out; whether an item is in the way also depends on their sizes (`fitsUnder`), which may switch
 * once after they meet. A limit that stops the side only for a stretch in between (both items
 * with room under them) is not found. A cap changes no step of the search, it only ends it early.
 */
function firstHit(sweep: Sweep, limit: Limit, cap: number): number | null {
  const meets = (by: number) => sweptMeets(sweep, by, limit.pieces)
  const stops = (by: number) => meets(by) && limit.blocks(sweep.box(by))
  if (!meets(MAX_REACH)) return null
  const first = firstTrue(1, MAX_REACH, meets, cap)
  if (first === null) return null
  if (stops(first)) return first
  if (!stops(MAX_REACH)) return null
  return firstTrue(first, MAX_REACH, stops, cap)
}

/** The sides a building piece the item already overlaps is on, and the face it meets on each. */
function overlapSides(
  base: Item,
  piece: Point[],
): Partial<Record<FreeSide, number>> {
  const frame = itemFrame(base)
  const shared = footprintParts(base).flatMap((part) =>
    clipConvex(part, piece).map(frame.toLocal),
  )
  const box = boundingBox(shared)
  if (!box) return {}
  const sides: Partial<Record<FreeSide, number>> = {}
  if (box.maxY < 0) sides.back = box.maxY
  if (box.minY > 0) sides.front = box.minY
  if (box.maxX < 0) sides.left = box.maxX
  if (box.minX > 0) sides.right = box.minX
  if (Object.keys(sides).length > 0) return sides
  // Across the middle: the item is in the wall on every side.
  return {
    back: -base.depth / 2,
    front: base.depth / 2,
    left: -base.width / 2,
    right: base.width / 2,
  }
}

/** The line, in the item's frame, a side that is `by` away from what stops it would meet it on. */
function sideLine(base: Item, side: FreeSide, by: number): number {
  const half = side === 'left' || side === 'right' ? base.width : base.depth
  return (OUTWARD[side].x + OUTWARD[side].y) * (half / 2 + by)
}

/**
 * How much room the item's place has at a height, against the given limits (from `limitsAround`),
 * and where each side that is against something meets it.
 */
export function measurePlace(
  item: Item,
  height: number,
  limits: Limit[],
): PlaceMeasure {
  return measure(item, height, limits, MAX_REACH)
}

/**
 * Only where each side that is against something meets it, in the item's frame: the same as
 * `measurePlace(...).contact`, found faster (what `fitsInPlace` needs). A side is against what
 * it meets within ANCHOR_GAP + 1 mm of growth, so the search stops there: every step it takes is
 * a step of the full search, and the full search's answer is the same whenever it is that near.
 */
export function contactsOf(
  item: Item,
  height: number,
  limits: Limit[],
): Record<FreeSide, number | null> {
  return measure(item, height, limits, ANCHOR_GAP + 1).contact
}

/**
 * The measure, with the search for what stops each side ended at `cap` mm of growth: a reach is
 * exact up to `cap - 1` and null beyond it (MAX_REACH: the whole measure).
 */
function measure(
  item: Item,
  height: number,
  limits: Limit[],
  cap: number,
): PlaceMeasure {
  const base = candidateOf(item, {
    width: item.width,
    depth: item.depth,
    height,
  })
  const conflicts = new Set<LimitKind>()
  const contact: Record<FreeSide, number | null> = {
    left: null,
    right: null,
    back: null,
    front: null,
  }
  /** Sides already in a wall, and the pieces that count for each side. */
  const inWall = new Set<FreeSide>()
  const counted: Record<FreeSide, Limit[]> = {
    left: [],
    right: [],
    back: [],
    front: [],
  }
  for (const limit of limits) {
    if (!limit.blocks(base)) {
      for (const side of SIDES) counted[side].push(limit)
      continue
    }
    conflicts.add(limit.kind)
    if (limit.kind !== 'building') continue
    const sides = overlapSides(base, limit.pieces[0])
    for (const side of SIDES) {
      const face = sides[side]
      if (face === undefined) continue
      inWall.add(side)
      // The face nearest the middle is the one the side is against.
      const previous = contact[side]
      contact[side] =
        previous === null
          ? face
          : side === 'back' || side === 'left'
            ? Math.max(previous, face)
            : Math.min(previous, face)
    }
  }

  const reach = {} as Record<FreeSide, number | null>
  for (const side of SIDES) {
    if (inWall.has(side)) {
      reach[side] = 0
      continue
    }
    const sweep = sweepOf(base, side)
    let hit: number | null = null
    for (const limit of counted[side]) {
      // Only a nearer hit than the nearest so far changes the answer.
      const at = firstHit(sweep, limit, hit === null ? cap : hit - 1)
      if (at !== null && (hit === null || at < hit)) hit = at
    }
    reach[side] = hit === null ? null : hit - 1
    const gap = reach[side]
    if (gap !== null && gap <= ANCHOR_GAP)
      contact[side] = sideLine(base, side, gap)
  }

  const sum = (size: number, a: number | null, b: number | null) =>
    a === null || b === null ? null : size + a + b
  return {
    reach,
    maxWidth: sum(item.width, reach.left, reach.right),
    maxDepth: sum(item.depth, reach.back, reach.front),
    height,
    conflicts: KINDS.filter((kind) => conflicts.has(kind)),
    contact,
  }
}

/**
 * How far each side of an item can move out, the other three staying where they are, before it
 * runs into a wall, other furniture, a door's swing or (when tall) a window. Null for an unknown id.
 * `height` (the item's own by default) is the height of what would stand there.
 */
export function freeSpaceAround(
  plan: PlanDocument,
  itemId: string,
  options: { height?: number } = {},
): FreeSpace | null {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  if (!item) return null
  const { contact: _contact, ...space } = measurePlace(
    item,
    options.height ?? item.height,
    limitsAround(plan, item),
  )
  return space
}
