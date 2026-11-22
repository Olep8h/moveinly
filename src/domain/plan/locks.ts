// Locks. A locked thing stays where it is and as it is: it cannot be moved, resized, turned
// or deleted until it is unlocked. Its name, colour and product are not its place on the plan
// and can still change. A door or window is locked with the room or wall it is in.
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
  room: ['locked', 'name'],
  wall: ['locked'],
  structure: ['locked'],
  opening: ['locked'],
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

/** True when the room or free wall a door or window is in is locked. */
function isHostLocked(plan: PlanDocument, opening: Opening): boolean {
  const { host } = opening
  return host.kind === 'wall'
    ? plan.walls.some((wall) => wall.id === host.wallId && wall.locked === true)
    : plan.rooms.some((room) => room.id === host.roomId && room.locked === true)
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

/**
 * True when going from `before` to `after` would move, reshape or remove something that is
 * locked in `before`. The editor refuses such a change, whatever action it came from.
 */
export function violatesLocks(
  before: PlanDocument,
  after: PlanDocument,
): boolean {
  if (before === after) return false
  for (const kind of Object.keys(LISTS) as Array<LockTarget['kind']>) {
    const key = LISTS[kind]
    const was: ReadonlyArray<Lockable> = before[key]
    const now: ReadonlyArray<Lockable> = after[key]
    // Doors and windows are also held by their room or wall, so they are looked at even when
    // their own list did not change hands... but a list that is the very same holds no change.
    if (was === now) continue
    let nowById: Map<string, Lockable> | null = null
    for (const entry of was) {
      const isHeld =
        entry.locked === true ||
        (kind === 'opening' && isHostLocked(before, entry as Opening))
      if (!isHeld) continue
      nowById ??= new Map(now.map((item) => [item.id, item]))
      const next = nowById.get(entry.id)
      if (next === entry) continue
      if (!next) return true
      if (
        fixedPart(entry, FREE_FIELDS[kind]) !==
        fixedPart(next, FREE_FIELDS[kind])
      )
        return true
    }
  }
  return false
}
