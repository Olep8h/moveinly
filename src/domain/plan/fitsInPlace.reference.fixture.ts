// For tests only: `fitsInPlace.ts`, and `fitForPlace` and `fitAmount` of `fitRanking.ts`, as they
// were before the contact search was bounded (2026-12-01), on the reference `freeSpace`. The
// faster code must agree with them (`fitsInPlace.equivalence.test.ts`). Do not change them, and
// do not import them outside tests.
import { footprintParts } from '../geometry/items'
import { boundingBox, clipConvex } from '../geometry/polygon'
import { dot, sub } from '../geometry/vec'
import { candidateOf, itemFrame, limitsAround } from './freeSpaceLimits'
import { freeSpaceAround, measurePlace } from './freeSpace.reference.fixture'
import type { ItemFrame, Limit } from './freeSpaceLimits'
import type { Point } from '../geometry/vec'
import type { PlaceFit, ProductSide, ProductSize } from './fitRanking'
import type { Item, PlanDocument } from './schema'

export type Fit =
  | { fits: true; centre: Point }
  | { fits: false; reason: 'too-tall' | 'no-room' }

/** Wider than any plan: the band a piece of the product sweeps along its width. */
const FAR = 1_000_000

const isSize = (value: number) => Number.isFinite(value) && value > 0

/** The product, its left end at `left` and its back at `back` in the item's frame. */
function placed(
  shape: Item,
  frame: ItemFrame,
  left: number,
  back: number,
): Item {
  return {
    ...shape,
    ...frame.toPlan({ x: left + shape.width / 2, y: back + shape.depth / 2 }),
  }
}

/**
 * The product at the whole-millimetre points around where it would ideally stand, nearest first.
 * Rounding to the nearest alone can push it into the wall it stands against.
 */
function onWholeMillimetres(product: Item): Item[] {
  const xs = [Math.floor(product.x), Math.ceil(product.x)]
  const ys = [Math.floor(product.y), Math.ceil(product.y)]
  return xs
    .flatMap((x) => ys.map((y) => ({ ...product, x, y })))
    .sort(
      (a, b) =>
        Math.hypot(a.x - product.x, a.y - product.y) -
        Math.hypot(b.x - product.x, b.y - product.y),
    )
}

/**
 * Where the left end of a sliding product may go, nearest to the centred place first: the centred
 * place, the ends of the range, and every place where it starts or stops touching a limit or
 * covers exactly half of a window. Free places nearest the middle are always among these.
 */
function slidePlaces(
  shape: Item,
  frame: ItemFrame,
  back: number,
  range: { lo: number; hi: number },
  limits: Limit[],
): number[] {
  const centred = -shape.width / 2
  const reference = placed(shape, frame, centred, back)
  const parts = footprintParts(reference).flatMap((part) => {
    const box = boundingBox(part.map(frame.toLocal))
    return box ? [box] : []
  })
  const places = [centred, range.lo, range.hi]
  for (const limit of limits) {
    for (const piece of limit.pieces) {
      const local = piece.map(frame.toLocal)
      for (const part of parts) {
        const band = [
          { x: -FAR, y: part.minY },
          { x: FAR, y: part.minY },
          { x: FAR, y: part.maxY },
          { x: -FAR, y: part.maxY },
        ]
        const crossing = boundingBox(clipConvex(local, band))
        if (!crossing) continue
        // Where this part of the product just touches the piece on either side.
        places.push(
          centred + crossing.minX - part.maxX,
          centred + crossing.maxX - part.minX,
        )
      }
    }
    const zone = limit.zone
    if (!zone) continue
    // How the product's extent along the window moves as the product slides.
    const axis = sub(frame.toPlan({ x: 1, y: 0 }), frame.toPlan({ x: 0, y: 0 }))
    const rate = dot(axis, zone.line.direction)
    if (Math.abs(rate) < 1e-6) continue
    const along = footprintParts(reference)
      .flat()
      .map((point) => dot(sub(point, zone.line.start), zone.line.direction))
    // It covers exactly half when one of its ends is at the middle of the window.
    const middle = (zone.near + zone.far) / 2
    places.push(
      centred + (middle - Math.max(...along)) / rate,
      centred + (middle - Math.min(...along)) / rate,
    )
  }
  return [
    ...new Set(
      places
        .filter((place) => place >= range.lo - 1e-6 && place <= range.hi + 1e-6)
        .map((place) => Math.min(range.hi, Math.max(range.lo, place))),
    ),
  ].sort((a, b) => Math.abs(a - centred) - Math.abs(b - centred) || a - b)
}

/**
 * Whether a product of these sizes fits in the item's place, and where its centre would go.
 * `height` is the item's own when not given. Null for an unknown id, or a size that is not a
 * positive number.
 */
export function fitsInPlace(
  plan: PlanDocument,
  itemId: string,
  size: { width: number; depth: number; height?: number },
): Fit | null {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  if (!item) return null
  const height = size.height ?? item.height
  if (![size.width, size.depth, height].every(isSize)) return null
  if (item.elevation + height > plan.ceilingHeight)
    return { fits: false, reason: 'too-tall' }

  const limits = limitsAround(plan, item)
  const { contact } = measurePlace(item, height, limits)
  const frame = itemFrame(item)
  const shape = candidateOf(item, { ...size, height })
  const { width, depth } = size

  // Depth never slides: the back or the front stays against what it is against.
  const back =
    contact.back !== null
      ? contact.back
      : contact.front !== null
        ? contact.front - depth
        : -depth / 2
  let lefts: number[]
  if (contact.left !== null && contact.right !== null) lefts = [-width / 2]
  else if (contact.left !== null) lefts = [contact.left]
  else if (contact.right !== null) lefts = [contact.right - width]
  else {
    // It covers the place: all of it when wider, within it when narrower.
    const own = item.width / 2
    const range = {
      lo: Math.min(own - width, -own),
      hi: Math.max(-own, own - width),
    }
    lefts = slidePlaces(shape, frame, back, range, limits)
  }

  for (const left of lefts) {
    for (const product of onWholeMillimetres(
      placed(shape, frame, left, back),
    )) {
      if (!limits.some((limit) => limit.blocks(product)))
        return { fits: true, centre: { x: product.x, y: product.y } }
    }
  }
  return { fits: false, reason: 'no-room' }
}

const SNUG_MARGIN = 20
const SIDES: readonly ProductSide[] = ['width', 'depth', 'height']
/**
 * How a product of this size fits the stand-in's place. A side the product does not state (null,
 * or absent in loose data) is unknown: the product does not fit only if it fails even with that
 * side at its smallest (1 mm), otherwise it is unknown. The stand-in's own size is no guide: a
 * real product may be shallower. A stand-in that is not a rectangle (a corner or U sofa, a round
 * table) judges the product by its own shape, but "fits" needs the product's whole rectangle free:
 * the shop's sizes are the box, and the corner may be on the other side (decision of 2026-11-30).
 * Null for an unknown stand-in.
 */
export function fitForPlace(
  plan: PlanDocument,
  itemId: string,
  size: ProductSize,
): PlaceFit | null {
  if (!plan.items.some((item) => item.id === itemId)) return null
  // `== null` also catches a side absent from data that did not keep to the type.
  const missing = SIDES.filter((side) => size[side] == null)
  const check = (on: PlanDocument, smallest: number, margin: number): Fit =>
    // fitsInPlace gives null only for a size that is not a positive number: no room for it.
    fitsInPlace(on, itemId, {
      width: (size.width ?? smallest) + margin,
      depth: (size.depth ?? smallest) + margin,
      height: (size.height ?? smallest) + margin,
    }) ?? { fits: false, reason: 'no-room' }
  const own = check(plan, 1, 0)
  if (!own.fits) return { status: 'no', reason: own.reason }
  if (missing.length > 0) return { status: 'unknown', missing }
  const box = asRectangle(plan, itemId)
  if (box !== plan && !check(box, 1, 0).fits)
    return { status: 'snug', centre: own.centre, corner: true }
  const larger = check(box, 1, SNUG_MARGIN)
  return { status: larger.fits ? 'fits' : 'snug', centre: own.centre }
}

/** The plan with the stand-in as a plain rectangle; the plan itself when it is one already. */
function asRectangle(plan: PlanDocument, itemId: string): PlanDocument {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  if (!item || item.shape.kind === 'rect') return plan
  return {
    ...plan,
    items: plan.items.map((candidate) =>
      candidate.id === itemId
        ? { ...candidate, shape: { kind: 'rect' } }
        : candidate,
    ),
  }
}

/**
 * How much room a product leaves in the place, or how far it is over: the smallest spare of the
 * limited sides (the free width and depth around the stand-in, the room's height above it), or
 * the largest overrun, in mm, with the side it is on. Null when a side is not stated, or for an
 * unknown stand-in.
 */
export function fitAmount(
  plan: PlanDocument,
  itemId: string,
  size: ProductSize,
):
  | { spare: number; side: ProductSide }
  | { over: number; side: ProductSide }
  | null {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  const { width, depth, height } = size
  if (!item || width == null || depth == null || height == null) return null
  const space = freeSpaceAround(plan, itemId, { height })
  if (!space) return null
  const gaps: Array<{ gap: number; side: ProductSide }> = [
    ...(space.maxWidth === null
      ? []
      : [{ gap: space.maxWidth - width, side: 'width' as const }]),
    ...(space.maxDepth === null
      ? []
      : [{ gap: space.maxDepth - depth, side: 'depth' as const }]),
    { gap: plan.ceilingHeight - item.elevation - height, side: 'height' },
  ]
  // The first of equal gaps: width, then depth, then height.
  const smallest = gaps.reduce((least, entry) =>
    entry.gap < least.gap ? entry : least,
  )
  return smallest.gap >= 0
    ? { spare: smallest.gap, side: smallest.side }
    : { over: -smallest.gap, side: smallest.side }
}
