// The draft's doors on the Check step: how each is drawn over the sheet (in its pixels), which way
// it opens in words' parts, and which of them a press means. Pure.
import {
  doorSides,
  openingHostLine,
  openingSymbol,
  pointOnHost,
} from '#/domain'
import type { PlacedDoor, PlanDocument, Point } from '#/domain'

/** Where on the picture the hinges are (or a sliding door's open leaf). */
export type DoorEnd = 'top' | 'right' | 'bottom' | 'left'

export interface DraftDoor {
  /** Its place in the draft: what a turn is kept by. */
  index: number
  /** Its direction could not be read, and nobody has turned it yet. */
  unsure: boolean
  /** The gap in the wall, along the wall's middle: the same however the door is turned. */
  a: Point
  b: Point
  leaf: readonly Point[]
  /** The path of the leaf's tip; null for a sliding door. */
  arc: readonly Point[] | null
  /** The names of the two rooms it joins, in the plan's order; null is outside. */
  rooms: [string | null, string | null]
  /** The room it opens into, or slides along; null is outside. */
  into: string | null
  end: DoorEnd
}

const middle = (a: Point, b: Point): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
})

function endTowards(from: Point, to: Point): DoorEnd {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left'
  return dy > 0 ? 'bottom' : 'top'
}

export function draftDoors(
  plan: PlanDocument,
  placed: readonly PlacedDoor[],
  mmPerPixel: number,
): DraftDoor[] {
  const toPx = (p: Point): Point => ({
    x: p.x / mmPerPixel,
    y: p.y / mmPerPixel,
  })
  return placed.flatMap(({ openingId, index, guessed }) => {
    const door = plan.openings.find((opening) => opening.id === openingId)
    if (door?.type !== 'door') return []
    const line = openingHostLine(plan, door.host)
    if (!line) return []
    const { leaf, arc } = openingSymbol(line, door)
    if (!leaf) return []
    const across = (line.bandFrom + line.bandTo) / 2
    const a = toPx(pointOnHost(line, door.offset, across))
    const b = toPx(pointOnHost(line, door.offset + door.width, across))
    const { into, from } = doorSides(plan, door)
    const rooms = plan.rooms
      .filter((room) => room === into || room === from)
      .map((room) => room.name)
    const hinge = door.hinge === 'start' ? a : b
    return [
      {
        index,
        unsure: guessed,
        a,
        b,
        leaf: leaf.map(toPx),
        arc: arc ? arc.map(toPx) : null,
        rooms: [rooms[0] ?? null, rooms[1] ?? null],
        into: into?.name ?? null,
        end: endTowards(middle(a, b), hinge),
      },
    ]
  })
}

/** How far a point is from the gap of a door. */
function distanceTo(door: Pick<DraftDoor, 'a' | 'b'>, p: Point): number {
  const { a, b } = door
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length2 = dx * dx + dy * dy
  const t =
    length2 === 0
      ? 0
      : Math.min(
          1,
          Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2),
        )
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}

/**
 * The door a press at `p` means: the nearest gap within `reach`, or within the door's own width, so
 * its leaf can be pressed whichever way it opens. Where the areas of two doors meet, each keeps the
 * half nearer to it, and a second press at the same place turns the same door again.
 */
export function doorAt<T extends Pick<DraftDoor, 'a' | 'b'>>(
  doors: readonly T[],
  p: Point,
  reach: number,
): T | null {
  let best: { door: T; distance: number } | null = null
  for (const door of doors) {
    const distance = distanceTo(door, p)
    const width = Math.hypot(door.b.x - door.a.x, door.b.y - door.a.y)
    if (distance > Math.max(reach, width)) continue
    if (!best || distance < best.distance) best = { door, distance }
  }
  return best?.door ?? null
}

/** The corners of the box around a door's gap that reaches `reach` from its middle at least, every way. */
export function doorTarget(
  door: Pick<DraftDoor, 'a' | 'b'>,
  reach: number,
): Point[] {
  const { a, b } = door
  const width = Math.hypot(b.x - a.x, b.y - a.y)
  const along =
    width === 0
      ? { x: 1, y: 0 }
      : { x: (b.x - a.x) / width, y: (b.y - a.y) / width }
  const at = middle(a, b)
  const half = Math.max(reach, width / 2)
  const corner = (u: number, v: number): Point => ({
    x: at.x + along.x * half * u - along.y * reach * v,
    y: at.y + along.y * half * u + along.x * reach * v,
  })
  return [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]
}
