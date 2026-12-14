// The draft's doors, windows and passages put into the plan's walls: each goes into the wall
// nearest the middle of its segment, as wide as the segment runs along that wall. One that finds
// no wall, or would cut into another, is left out and counted. A door opens the way the draft
// says (the room it opens into, the end its hinges are at); a wide door, or one the draft calls
// sliding, slides, so the plan never shows one leaf with a huge arc.
import {
  DEFAULT_DOOR,
  DEFAULT_WINDOW,
  createOpening,
  findOpeningHostAt,
  isOpeningSpanFree,
  pointOnHost,
} from '../plan/openings'
import { polygonContainsPoint } from '../geometry/polygon'
import { dot, sub } from '../geometry/vec'
import type { HostLine } from '../plan/openings'
import type { Door, Opening, PlanDocument, Room } from '../plan/schema'
import type { Point } from '../geometry/vec'

/** A segment shorter than this along its wall (mm) was drawn across it: the default width then. */
const MIN_DRAWN_WIDTH = 300
/** A door wider than this (mm) slides: one leaf this wide would sweep half a room. */
export const WIDE_DOOR = 1100
/** How far past the wall's face (mm, at most) the side a door opens to is looked at. */
const PROBE = 400

export interface DrawnOpening {
  type: Opening['type']
  from: Point
  to: Point
  /** A door: the plan room's id it opens into, `outside`, or null when not known. */
  opensInto?: string | null
  /** A door: the end of from→to its hinges are at, or null when not known. */
  hingeEnd?: 'start' | 'end' | null
  leaves?: 'single' | 'double' | 'sliding' | null
}

/** A door that found its wall: its place in the draft, and whether its direction had to be guessed. */
export interface PlacedDoor {
  openingId: string
  index: number
  guessed: boolean
}

/** The room a point lies in (the last drawn wins, as on the plan); null outside every room. */
function roomAt(plan: PlanDocument, point: Point): Room | null {
  for (let i = plan.rooms.length - 1; i >= 0; i--)
    if (polygonContainsPoint(plan.rooms[i].points, point)) return plan.rooms[i]
  return null
}

/** Outside the flat: no room there, or a balcony, loggia or terrace. */
const isOutside = (room: Room | null) => room === null || room.kind !== 'room'

/** The rooms on the two sides of a door: `left` of its host's direction, and `right`. */
export function roomsBeside(
  plan: PlanDocument,
  line: HostLine,
  door: Pick<Door, 'offset' | 'width'>,
): { left: Room | null; right: Room | null } {
  const middle = door.offset + door.width / 2
  const reach = Math.min(PROBE, door.width / 2)
  return {
    left: roomAt(plan, pointOnHost(line, middle, line.bandTo + reach)),
    right: roomAt(plan, pointOnHost(line, middle, line.bandFrom - reach)),
  }
}

/** The side of the host (`left` of its direction, or `right`) the door's leaf opens to; null when unclear. */
function sideOf(
  plan: PlanDocument,
  line: HostLine,
  door: Door,
  opensInto: string,
): Door['swing'] | null {
  const { left, right } = roomsBeside(plan, line, door)
  const into = (room: Room | null) =>
    opensInto === 'outside' ? isOutside(room) : room?.id === opensInto
  if (into(left) && !into(right)) return 'left'
  if (into(right) && !into(left)) return 'right'
  return null
}

/** The door's hinge on the host: the drawn end, turned into the host's own direction. */
function hingeOf(line: HostLine, drawn: DrawnOpening): Door['hinge'] | null {
  if (!drawn.hingeEnd) return null
  const along = dot(sub(drawn.to, drawn.from), line.direction)
  if (Math.abs(along) < MIN_DRAWN_WIDTH / 2) return null
  return (drawn.hingeEnd === 'start') === along > 0 ? 'start' : 'end'
}

/**
 * The door as the plan holds it, and whether its direction had to be guessed. A sliding leaf
 * parks on the side of the opening with more wall, along the face of the room it opens into
 * when that is known.
 */
function doorOf(
  plan: PlanDocument,
  door: Door,
  line: HostLine,
  drawn: DrawnOpening,
  sizesKnown: boolean,
): { door: Door; guessed: boolean } {
  const side = drawn.opensInto
    ? sideOf(plan, line, door, drawn.opensInto)
    : null
  if (drawn.leaves === 'sliding' || (sizesKnown && door.width > WIDE_DOOR)) {
    const before = door.offset
    const after = line.length - door.offset - door.width
    return {
      door: {
        ...door,
        operation: 'sliding',
        hinge: before >= after ? 'start' : 'end',
        swing: side ?? door.swing,
      },
      guessed: false,
    }
  }
  // Two leaves narrow enough for one: which side the hinges are on does not matter.
  const hinge = drawn.leaves === 'double' ? door.hinge : hingeOf(line, drawn)
  return {
    door: { ...door, hinge: hinge ?? door.hinge, swing: side ?? door.swing },
    guessed: side === null || hinge === null,
  }
}

/**
 * `sizesKnown` is false while the plan has no real scale: a door's width in millimetres means
 * nothing then, so no door slides for being wide.
 */
export function placeOpenings(
  plan: PlanDocument,
  drawn: readonly DrawnOpening[],
  tolerance: number,
  sizesKnown = true,
): { openings: Opening[]; leftOut: number; doors: PlacedDoor[] } {
  const openings: Opening[] = []
  const doors: PlacedDoor[] = []
  let leftOut = 0
  for (const [index, opening] of drawn.entries()) {
    const sofar = { ...plan, openings }
    const middle = {
      x: (opening.from.x + opening.to.x) / 2,
      y: (opening.from.y + opening.to.y) / 2,
    }
    const hit = findOpeningHostAt(sofar, middle, tolerance)
    if (!hit) {
      leftOut++
      continue
    }
    const along = Math.abs(
      dot(sub(opening.to, opening.from), hit.line.direction),
    )
    const usual =
      opening.type === 'window' ? DEFAULT_WINDOW.width : DEFAULT_DOOR.width
    const wanted = along >= MIN_DRAWN_WIDTH ? along : usual
    const width = Math.floor(Math.min(wanted, hit.line.length) / 10) * 10
    if (width <= 0) {
      leftOut++
      continue
    }
    const offset = Math.round(
      Math.min(hit.line.length - width, Math.max(0, hit.along - width / 2)),
    )
    if (!isOpeningSpanFree(sofar, hit.host, offset, width)) {
      leftOut++
      continue
    }
    const placed = {
      ...createOpening(opening.type, hit.host, offset, hit.line),
      width,
    }
    if (placed.type !== 'door') {
      openings.push(placed)
      continue
    }
    const { door, guessed } = doorOf(
      plan,
      placed,
      hit.line,
      opening,
      sizesKnown,
    )
    doors.push({ openingId: door.id, index, guessed })
    openings.push(door)
  }
  return { openings, leftOut, doors }
}
