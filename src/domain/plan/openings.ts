// Doors and windows: where they sit in their host wall, what they look like on the plan,
// and what happens to them when the host changes.
import { convexPolygonsOverlap } from '../geometry/items'
import { roomWalls } from '../geometry/walls'
import { add, distance, dot, scale, sub } from '../geometry/vec'
import { createId } from './factory'
import type { Point } from '../geometry/vec'
import type { Door, Opening, OpeningHost, PlanDocument } from './schema'

export const DEFAULT_DOOR = { width: 800, height: 2000, sillHeight: 0 }
export const DEFAULT_WINDOW = { width: 1200, height: 1400, sillHeight: 900 }
/** Number of straight segments in the arc of a door swing. */
const DOOR_ARC_SEGMENTS = 16

/**
 * The line an opening is measured along, and the wall band it cuts through.
 * `normal` points to the left of `direction` as seen on screen; the band lies
 * between `bandFrom` and `bandTo` millimetres along that normal.
 */
export interface HostLine {
  start: Point
  end: Point
  /** Unit vector from start to end. */
  direction: Point
  normal: Point
  length: number
  bandFrom: number
  bandTo: number
}

function lineBetween(
  start: Point,
  end: Point,
  bandFrom: number,
  bandTo: number,
): HostLine | null {
  const length = distance(start, end)
  if (length === 0) return null
  const direction = scale(sub(end, start), 1 / length)
  return {
    start,
    end,
    // Adding 0 turns -0 into 0.
    direction: { x: direction.x + 0, y: direction.y + 0 },
    normal: { x: direction.y + 0, y: -direction.x + 0 },
    length,
    bandFrom,
    bandTo,
  }
}

/**
 * The host of an opening as a line: the inner edge of a room (the band is the derived wall,
 * on the outer side) or the centre line of a free wall (the band is centred on it).
 * Null when the host does not exist or has no length.
 */
export function openingHostLine(
  plan: PlanDocument,
  host: OpeningHost,
): HostLine | null {
  if (host.kind === 'wall') {
    const wall = plan.walls.find((entry) => entry.id === host.wallId)
    return wall
      ? lineBetween(wall.a, wall.b, -wall.thickness / 2, wall.thickness / 2)
      : null
  }

  const room = plan.rooms.find((entry) => entry.id === host.roomId)
  const derived = room
    ? roomWalls(room, plan.wallThickness).find(
        (wall) => wall.pointId === host.pointId,
      )
    : undefined
  if (!derived) return null
  const [start, end, outerEnd, outerStart] = derived.polygon
  const line = lineBetween(start, end, 0, derived.thickness)
  if (!line) return null
  // The outer face tells which side of the edge the wall is on.
  const outward = sub(
    scale(add(outerEnd, outerStart), 0.5),
    scale(add(start, end), 0.5),
  )
  return dot(line.normal, outward) >= 0
    ? line
    : { ...line, bandFrom: -derived.thickness, bandTo: 0 }
}

export function sameHost(a: OpeningHost, b: OpeningHost): boolean {
  if (a.kind === 'wall') return b.kind === 'wall' && a.wallId === b.wallId
  return (
    b.kind === 'roomEdge' && a.roomId === b.roomId && a.pointId === b.pointId
  )
}

/** The plan point `along` millimetres from the start of the host and `across` millimetres to its left. */
export function pointOnHost(
  line: HostLine,
  along: number,
  across: number,
): Point {
  const point = add(
    add(line.start, scale(line.direction, along)),
    scale(line.normal, across),
  )
  return { x: point.x + 0, y: point.y + 0 }
}

/** Which way a new door opens: into the room for a room edge; a free wall has no inside. */
export function inwardSwing(line: HostLine): Door['swing'] {
  return line.bandFrom >= 0 ? 'right' : 'left'
}

/** A door, window or passage of the default size at `offset` along its host. */
export function createOpening(
  type: Opening['type'],
  host: OpeningHost,
  offset: number,
  line: HostLine,
): Opening {
  const base = { id: createId(), host, offset: Math.round(offset) }
  if (type === 'window') return { ...base, type, ...DEFAULT_WINDOW }
  // A passage is as wide and as high as a door.
  if (type === 'passage') return { ...base, type, ...DEFAULT_DOOR }
  return {
    ...base,
    type,
    ...DEFAULT_DOOR,
    hinge: 'start',
    swing: inwardSwing(line),
    operation: 'swing',
  }
}

/** What an opening looks like on the plan, in plan millimetres. */
export interface OpeningSymbol {
  /** The cut through the wall band: [near inner, far inner, far outer, near outer] along the host. */
  polygon: Point[]
  /** Door leaf in the open position, from the hinge to its tip. */
  leaf?: [Point, Point]
  /** Path of the leaf tip, from the open position to the closed one. */
  arc?: Point[]
  /** Window pane, along the middle of the wall (or a third in, when there are two). */
  glass?: [Point, Point]
  /** The second pane of a window that reaches the floor: such a window is drawn with two. */
  secondGlass?: [Point, Point]
  /** Where a sliding leaf travels: from its parked position across the opening. */
  track?: [Point, Point]
  /** The slot in the wall a pocket door slides into. */
  pocket?: Point[]
}

/** A sill up to this high (millimetres) is the floor: the window is one to walk up to, or through. */
const FLOOR_SILL_MAX = 100
/** How far from the face of the wall a sliding leaf runs, and how thick a pocket slot is drawn. */
const SLIDING_LEAF_GAP = 40
const POCKET_THICKNESS = 50

/** True for a window that starts at the floor (a French window, a balcony door). */
export function isFloorLength(opening: Opening): boolean {
  return opening.type === 'window' && opening.sillHeight <= FLOOR_SILL_MAX
}

/**
 * The stretch of the host a sliding or pocket leaf occupies when the door is open: beside the
 * opening, on its `hinge` side. Null for anything that does not slide.
 */
export function slidingLeafSpan(opening: Opening): [number, number] | null {
  if (opening.type !== 'door' || opening.operation === 'swing') return null
  return opening.hinge === 'start'
    ? [opening.offset - opening.width, opening.offset]
    : [opening.offset + opening.width, opening.offset + 2 * opening.width]
}

export function openingSymbol(line: HostLine, opening: Opening): OpeningSymbol {
  const near = opening.offset
  const far = opening.offset + opening.width
  const polygon = [
    pointOnHost(line, near, line.bandFrom),
    pointOnHost(line, far, line.bandFrom),
    pointOnHost(line, far, line.bandTo),
    pointOnHost(line, near, line.bandTo),
  ]

  if (opening.type === 'passage') return { polygon }
  if (opening.type === 'window') {
    const pane = (share: number): [Point, Point] => {
      // In whole millimetres: thirds of a wall do not need more.
      const across = Math.round(
        line.bandFrom + (line.bandTo - line.bandFrom) * share,
      )
      return [pointOnHost(line, near, across), pointOnHost(line, far, across)]
    }
    const inner = line.bandFrom >= 0 ? 1 / 3 : 2 / 3
    return isFloorLength(opening)
      ? { polygon, glass: pane(inner), secondGlass: pane(1 - inner) }
      : { polygon, glass: pane(1 / 2) }
  }

  const parked = slidingLeafSpan(opening)
  if (parked && opening.operation === 'pocket') {
    const middle = (line.bandFrom + line.bandTo) / 2
    // Listed from the room side of the wall outwards.
    const way = line.bandFrom >= 0 ? 1 : -1
    const from = middle - (way * POCKET_THICKNESS) / 2
    const to = middle + (way * POCKET_THICKNESS) / 2
    return {
      polygon,
      pocket: [
        pointOnHost(line, parked[0], from),
        pointOnHost(line, parked[1], from),
        pointOnHost(line, parked[1], to),
        pointOnHost(line, parked[0], to),
      ],
    }
  }
  if (parked) {
    // Just off the face of the wall the leaf runs along.
    const across =
      opening.swing === 'left'
        ? line.bandTo + SLIDING_LEAF_GAP
        : line.bandFrom - SLIDING_LEAF_GAP
    return {
      polygon,
      leaf: [
        pointOnHost(line, parked[0], across),
        pointOnHost(line, parked[1], across),
      ],
      track: [
        pointOnHost(line, Math.min(parked[0], near), across),
        pointOnHost(line, Math.max(parked[1], far), across),
      ],
    }
  }

  // The leaf hangs on the face of the wall it opens towards.
  const side = opening.swing === 'left' ? 1 : -1
  const face = side === 1 ? line.bandTo : line.bandFrom
  const hingeAlong = opening.hinge === 'start' ? near : far
  // From the hinge towards the other jamb.
  const closing = opening.hinge === 'start' ? 1 : -1
  const arc = Array.from({ length: DOOR_ARC_SEGMENTS + 1 }, (_, index) => {
    // 0 is fully open (at a right angle to the wall), a quarter turn later the door is closed.
    const angle = (index / DOOR_ARC_SEGMENTS) * (Math.PI / 2)
    return pointOnHost(
      line,
      hingeAlong + closing * Math.sin(angle) * opening.width,
      face + side * Math.cos(angle) * opening.width,
    )
  })
  return {
    polygon,
    leaf: [pointOnHost(line, hingeAlong, face), arc[0]],
    arc,
  }
}

/**
 * The floor a door leaf sweeps when it opens: the hinge, then the arc from fully open to closed.
 * A convex shape, so it can be tested for overlap as it is. Empty for anything but a hinged door.
 */
export function doorSwingArea(line: HostLine, opening: Opening): Point[] {
  const symbol = openingSymbol(line, opening)
  return symbol.leaf && symbol.arc ? [symbol.leaf[0], ...symbol.arc] : []
}

/**
 * The nearest offset (integer millimetres) at which an opening of this width lies within a host
 * of this length. Null when the opening is wider than the host.
 */
export function clampOpeningOffset(
  hostLength: number,
  width: number,
  offset: number,
): number | null {
  const max = Math.floor(hostLength - width)
  if (max < 0) return null
  return Math.min(max, Math.max(0, Math.round(offset))) + 0
}

/** The cut an opening span makes through the wall band of its host. */
function spanPolygon(line: HostLine, offset: number, width: number): Point[] {
  return [
    pointOnHost(line, offset, line.bandFrom),
    pointOnHost(line, offset + width, line.bandFrom),
    pointOnHost(line, offset + width, line.bandTo),
    pointOnHost(line, offset, line.bandTo),
  ]
}

/**
 * True when no other opening is in the way of the span. Openings may touch.
 * Openings on other hosts count too: two rooms that share a wall each have an edge in it,
 * and a cut hosted on one must not land on a cut hosted on the other.
 */
export function isOpeningSpanFree(
  plan: PlanDocument,
  host: OpeningHost,
  offset: number,
  width: number,
  ignoreOpeningId?: string,
): boolean {
  const line = openingHostLine(plan, host)
  const cut = line ? spanPolygon(line, offset, width) : []
  return plan.openings.every((other) => {
    if (other.id === ignoreOpeningId) return true
    if (sameHost(other.host, host))
      return (
        other.offset >= offset + width || other.offset + other.width <= offset
      )
    const otherLine = openingHostLine(plan, other.host)
    return (
      !otherLine ||
      !convexPolygonsOverlap(
        cut,
        spanPolygon(otherLine, other.offset, other.width),
      )
    )
  })
}

/** An opening as it lies along a wall: from and to, in millimetres from the start of the host. */
export interface OpeningSpan {
  opening: Opening
  from: number
  to: number
}

/**
 * The openings in a wall and where along it they are, in the order they come. Openings of other
 * hosts in the same wall band count too (two rooms that share a wall).
 */
export function openingsAlong(
  plan: PlanDocument,
  host: OpeningHost,
): OpeningSpan[] {
  const line = openingHostLine(plan, host)
  if (!line) return []
  const band = spanPolygon(line, 0, line.length)
  const spans: OpeningSpan[] = []
  for (const opening of plan.openings) {
    if (sameHost(opening.host, host)) {
      const from = opening.offset
      spans.push({ opening, from, to: from + opening.width })
      continue
    }
    const otherLine = openingHostLine(plan, opening.host)
    if (!otherLine) continue
    const cut = spanPolygon(otherLine, opening.offset, opening.width)
    if (!convexPolygonsOverlap(band, cut)) continue
    const along = cut.map((point) =>
      dot(sub(point, line.start), line.direction),
    )
    spans.push({ opening, from: Math.min(...along), to: Math.max(...along) })
  }
  return spans.sort((a, b) => a.from - b.from)
}

/** The stretches of a host that other openings take, as [from, to] along it, sorted. */
export function takenSpans(
  plan: PlanDocument,
  host: OpeningHost,
  ignoreOpeningId?: string,
): Array<[number, number]> {
  return openingsAlong(plan, host)
    .filter((span) => span.opening.id !== ignoreOpeningId)
    .map((span): [number, number] => [span.from, span.to])
}

/** Where a plan point is relative to a host: along it, across it, and how far outside its band. */
function locate(line: HostLine, point: Point) {
  const offset = sub(point, line.start)
  const along = dot(offset, line.direction)
  const across = dot(offset, line.normal)
  const outsideAlong = Math.max(0, -along, along - line.length)
  const outsideAcross = Math.max(
    0,
    line.bandFrom - across,
    across - line.bandTo,
  )
  return { along, across, distance: Math.hypot(outsideAlong, outsideAcross) }
}

export interface HostHit {
  host: OpeningHost
  line: HostLine
  /** Position along the host, within its length. */
  along: number
  /** Distance from the point to the wall band; 0 inside it. */
  distance: number
}

/** Every wall an opening can sit in: the edges of rooms and the free walls. */
function allHosts(plan: PlanDocument): OpeningHost[] {
  return [
    ...plan.rooms.flatMap((room) =>
      room.points
        // A door or window needs a wall: not a railing, not an open edge.
        .filter((point) => (point.boundary ?? 'wall') === 'wall')
        .map((point): OpeningHost => ({
          kind: 'roomEdge',
          roomId: room.id,
          pointId: point.id,
        })),
    ),
    ...plan.walls.map((wall): OpeningHost => ({
      kind: 'wall',
      wallId: wall.id,
    })),
  ]
}

/** Where a plan point is relative to one host. Null when the host does not exist. */
export function locateOnHost(
  plan: PlanDocument,
  host: OpeningHost,
  point: Point,
): HostHit | null {
  const line = openingHostLine(plan, host)
  if (!line) return null
  const place = locate(line, point)
  return {
    host,
    line,
    along: Math.min(line.length, Math.max(0, place.along)),
    distance: place.distance,
  }
}

/** The wall nearest to a plan point, no further than `tolerance` millimetres from its band. */
export function findOpeningHostAt(
  plan: PlanDocument,
  point: Point,
  tolerance: number,
): HostHit | null {
  let best: HostHit | null = null
  for (const host of allHosts(plan)) {
    const hit = locateOnHost(plan, host, point)
    if (!hit || hit.distance > tolerance) continue
    if (best === null || hit.distance < best.distance) best = hit
  }
  return best
}

/** The opening under a plan point; `tolerance` (millimetres) widens every opening a little. */
export function findOpeningAt(
  plan: PlanDocument,
  point: Point,
  tolerance = 0,
): Opening | null {
  for (let index = plan.openings.length - 1; index >= 0; index--) {
    const opening = plan.openings[index]
    const line = openingHostLine(plan, opening.host)
    if (!line) continue
    const { along, across } = locate(line, point)
    if (
      along >= opening.offset - tolerance &&
      along <= opening.offset + opening.width + tolerance &&
      across >= line.bandFrom - tolerance &&
      across <= line.bandTo + tolerance
    )
      return opening
  }
  return null
}

/**
 * Fits the openings to their hosts after rooms or walls changed.
 * With `previous` (the plan before the change), an opening first keeps its place on the plan
 * when the start of its host moved along the wall: offsets are measured from that start.
 * Then each opening is pulled back inside its host.
 * Returns the same plan when nothing had to move, and null when an opening no longer fits
 * (its host is too short, or two openings would overlap).
 */
export function reconcileOpenings(
  plan: PlanDocument,
  previous?: PlanDocument,
): PlanDocument | null {
  let changed = false
  const openings: Opening[] = []
  for (const opening of plan.openings) {
    const line = openingHostLine(plan, opening.host)
    if (!line) return null
    const before = previous && openingHostLine(previous, opening.host)
    const startShift = before
      ? dot(sub(before.start, line.start), line.direction)
      : 0
    const offset = clampOpeningOffset(
      line.length,
      opening.width,
      opening.offset + startShift,
    )
    if (offset === null) return null
    if (offset !== opening.offset) changed = true
    openings.push(offset === opening.offset ? opening : { ...opening, offset })
  }
  if (!changed) return plan

  const fitted = { ...plan, openings }
  const isClear = openings.every((opening) =>
    isOpeningSpanFree(
      fitted,
      opening.host,
      opening.offset,
      opening.width,
      opening.id,
    ),
  )
  return isClear ? fitted : null
}

/**
 * True when a sliding or pocket door cannot open: the wall beside it, where its leaf goes, ends
 * too soon or has another opening in it.
 */
export function isLeafBlocked(plan: PlanDocument, opening: Opening): boolean {
  const span = slidingLeafSpan(opening)
  const line = span && openingHostLine(plan, opening.host)
  if (!span || !line) return false
  // Half a millimetre of slack: wall lengths are not whole numbers.
  if (span[0] < -0.5 || span[1] > line.length + 0.5) return true
  return takenSpans(plan, opening.host, opening.id).some(
    ([from, to]) => from < span[1] && to > span[0],
  )
}
