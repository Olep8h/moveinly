// Whether a product of given sizes fits in an item's place, and where it would stand. It grows
// from the item's place: a side against a wall stays there; a side against nothing lets it slide
// along its width while it still covers the place. See
// docs/superpowers/specs/2026-11-25-free-space-design.md.
import { footprintParts } from '../geometry/items'
import { boundingBox, clipConvex } from '../geometry/polygon'
import { dot, sub } from '../geometry/vec'
import { candidateOf, itemFrame, limitsAround } from './freeSpaceLimits'
import { measurePlace } from './freeSpace'
import type { ItemFrame, Limit } from './freeSpaceLimits'
import type { Point } from '../geometry/vec'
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
