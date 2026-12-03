// Locks. A locked thing stays where it is and as it is: it cannot be moved, resized, turned
// or deleted until it is unlocked. Its name, colour, product and budget are not its place on the plan
// and can still change. A door or window is locked with the room or wall it is in.
import { openingHostLine, pointOnHost, sameHost } from './openings'
import { facingEdges } from './roomEdges'
import type { Opening, PlanDocument } from './schema'

/** What can be locked, named the way the editor names what is selected. */
export interface LockTarget {
  kind: 'room' | 'wall' | 'structure' | 'opening' | 'item'
  id: string
}

const LISTS = {
  room: 'rooms',
  wall: 'walls',
  structure: 'structures',
  opening: 'openings',
  item: 'items',
} as const satisfies Record<LockTarget['kind'], keyof PlanDocument>

/** What may change on a locked thing of each kind: everything else is its place and shape. */
const FREE_FIELDS: Record<LockTarget['kind'], ReadonlyArray<string>> = {
  room: ['locked', 'name', 'budget'],
  wall: ['locked'],
  structure: ['locked'],
  // Where a door is on the plan is compared on its own (`placeOf`): its host and offset are
  // only how that place is written down, and change when a neighbouring corner moves.
  opening: ['locked', 'host', 'offset'],
  item: [
    'locked',
    'name',
    'color',
    'productId',
    'sizeFromProduct',
    'ignoreOverlap',
  ],
}

type Lockable = { id: string; locked?: boolean | undefined }

/**
 * True when the wall a door or window is in is held: the free wall or the room that hosts it
 * is locked, or the room on the other side of that wall is (the door is in its wall as well).
 */
function isHostLocked(plan: PlanDocument, opening: Opening): boolean {
  const { host } = opening
  if (host.kind === 'wall')
    return plan.walls.some(
      (wall) => wall.id === host.wallId && wall.locked === true,
    )
  const locked = plan.rooms.filter((room) => room.locked === true)
  if (locked.length === 0) return false
  if (locked.some((room) => room.id === host.roomId)) return true
  return facingEdges(plan, host.roomId, host.pointId).some((edge) =>
    locked.some((room) => room.id === edge.roomId),
  )
}

/** True when the thing cannot be changed: it is locked itself, or (a door, a window) the room or wall it is in is. */
export function isLocked(plan: PlanDocument, target: LockTarget): boolean {
  const list: ReadonlyArray<Lockable> = plan[LISTS[target.kind]]
  const found = list.find((entry) => entry.id === target.id)
  if (!found) return false
  if (found.locked === true) return true
  return (
    target.kind === 'opening' &&
    plan.openings.some(
      (opening) => opening.id === target.id && isHostLocked(plan, opening),
    )
  )
}

/** The same thing with or without its lock. A plan does not carry `locked: false` around. */
function relocked<T extends Lockable>(entry: T, locked: boolean): T {
  if ((entry.locked === true) === locked) return entry
  const { locked: _was, ...rest } = entry
  return (locked ? { ...rest, locked: true } : rest) as T
}

/** Locks or unlocks one thing. The same plan when there is nothing to change. */
export function withLock(
  plan: PlanDocument,
  target: LockTarget,
  locked: boolean,
): PlanDocument {
  const key = LISTS[target.kind]
  const list: ReadonlyArray<Lockable> = plan[key]
  const found = list.find((entry) => entry.id === target.id)
  if (!found || (found.locked === true) === locked) return plan
  return {
    ...plan,
    [key]: list.map((entry) =>
      entry === found ? relocked(entry, locked) : entry,
    ),
  }
}

const STRUCTURE = ['rooms', 'walls', 'structures', 'openings'] as const

/** True when the building itself is locked: every room, wall, column, door and window (and there is at least one). */
export function isStructureLocked(plan: PlanDocument): boolean {
  const all = STRUCTURE.flatMap((key): ReadonlyArray<Lockable> => plan[key])
  return all.length > 0 && all.every((entry) => entry.locked === true)
}

/**
 * Locks or unlocks the building itself in one go: rooms, walls, columns, doors and windows.
 * Furniture is left as it is: "the walls are final, now I place the furniture".
 */
export function withStructureLocked(
  plan: PlanDocument,
  locked: boolean,
): PlanDocument {
  return {
    ...plan,
    rooms: plan.rooms.map((entry) => relocked(entry, locked)),
    walls: plan.walls.map((entry) => relocked(entry, locked)),
    structures: plan.structures.map((entry) => relocked(entry, locked)),
    openings: plan.openings.map((entry) => relocked(entry, locked)),
  }
}

/** A thing without the fields that may change while it is locked, as text to compare. */
function fixedPart(entry: Lockable, free: ReadonlyArray<string>): string {
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(entry)
        .filter(([key]) => !free.includes(key))
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    ),
  )
}

/** A locked item that stands on another takes its height from it: that follows the support. */
const RIDER_FIELDS = ['standsOn', 'elevation']

/** Where a door or window is on the plan: the two ends of its span, as text to compare. */
function placeOf(plan: PlanDocument, opening: Opening): string {
  const line = openingHostLine(plan, opening.host)
  if (!line) return ''
  const ends = [opening.offset, opening.offset + opening.width].map((along) => {
    const point = pointOnHost(line, along, 0)
    return `${Math.round(point.x)},${Math.round(point.y)}`
  })
  return ends.sort().join(' ')
}

/** True when a door or window that is held in `before` is moved, reshaped or gone in `after`. */
function movesHeldOpening(before: PlanDocument, after: PlanDocument): boolean {
  const isHeld = (opening: Opening) =>
    opening.locked === true || isHostLocked(before, opening)
  const held = before.openings.filter(isHeld)
  if (held.length === 0) return false
  const nowById = new Map(after.openings.map((entry) => [entry.id, entry]))
  return held.some((entry) => {
    const next = nowById.get(entry.id)
    if (!next) return true
    return (
      fixedPart(entry, FREE_FIELDS.opening) !==
        fixedPart(next, FREE_FIELDS.opening) ||
      placeOf(before, entry) !== placeOf(after, next)
    )
  })
}

/** True when `after` has a door or window put into a wall that is held: a new one, or one brought from elsewhere. */
function entersHeldWall(before: PlanDocument, after: PlanDocument): boolean {
  if (before.openings === after.openings) return false
  const wasById = new Map(before.openings.map((entry) => [entry.id, entry]))
  return after.openings.some((entry) => {
    const was = wasById.get(entry.id)
    if (was === entry) return false
    if (was && sameHost(was.host, entry.host)) return false
    // Held by the wall as it was before the change: locking a room with its doors is not this.
    return isHostLocked(before, entry)
  })
}

/**
 * True when going from `before` to `after` would move, reshape or remove something that is
 * locked in `before`, or put a door or window into a locked wall. The editor refuses such a
 * change, whatever action it came from.
 */
export function violatesLocks(
  before: PlanDocument,
  after: PlanDocument,
): boolean {
  if (before === after) return false
  for (const kind of ['room', 'wall', 'structure', 'item'] as const) {
    const key = LISTS[kind]
    const was: ReadonlyArray<Lockable & { standsOn?: string | undefined }> =
      before[key]
    const now: ReadonlyArray<Lockable> = after[key]
    if (was === now) continue
    let nowById: Map<string, Lockable> | null = null
    for (const entry of was) {
      if (entry.locked !== true) continue
      nowById ??= new Map(now.map((item) => [item.id, item]))
      const next = nowById.get(entry.id)
      if (next === entry) continue
      if (!next) return true
      // Unlocked by this very change: the lock no longer holds it.
      if (next.locked !== true) continue
      const free =
        entry.standsOn === undefined
          ? FREE_FIELDS[kind]
          : [...FREE_FIELDS[kind], ...RIDER_FIELDS]
      if (fixedPart(entry, free) !== fixedPart(next, free)) return true
    }
  }
  // A door or window is held by its own lock and by the walls it is in: it is looked at
  // whenever it, a room or a wall changed, because its place follows from all three.
  if (
    before.openings === after.openings &&
    before.rooms === after.rooms &&
    before.walls === after.walls
  )
    return false
  return movesHeldOpening(before, after) || entersHeldWall(before, after)
}
