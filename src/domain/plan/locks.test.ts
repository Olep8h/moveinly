import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createStructure,
  createWall,
} from './factory'
import {
  isLocked,
  isStructureLocked,
  violatesLocks,
  withLock,
  withStructureLocked,
} from './locks'
import { createOpening, openingHostLine } from './openings'
import type { OpeningHost, PlanDocument } from './schema'

const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const wall = createWall({ a: { x: 6000, y: 0 }, b: { x: 6000, y: 3000 } })
const column = createStructure({ x: 2000, y: 1500, width: 300, depth: 300 })
const sofa = createItem({
  kind: 'sofa',
  name: 'Sofa',
  x: 1000,
  y: 1000,
  width: 2000,
  depth: 900,
  height: 800,
  color: '#fbc1b8',
})
const host: OpeningHost = {
  kind: 'roomEdge',
  roomId: room.id,
  pointId: room.points[0].id,
}
const bare: PlanDocument = {
  ...createEmptyPlan(),
  rooms: [room],
  walls: [wall],
  structures: [column],
  items: [sofa],
}
const line = openingHostLine(bare, host)
if (!line) throw new Error('no host line')
const door = createOpening('door', host, 500, line)
const plan: PlanDocument = { ...bare, openings: [door] }

const item = (document: PlanDocument) => document.items[0]

describe('locks', () => {
  it('locks and unlocks one thing, leaving the rest of the plan as it is', () => {
    const locked = withLock(plan, { kind: 'item', id: sofa.id }, true)
    expect(item(locked).locked).toBe(true)
    expect(isLocked(locked, { kind: 'item', id: sofa.id })).toBe(true)
    expect(locked.rooms).toBe(plan.rooms)
    const unlocked = withLock(locked, { kind: 'item', id: sofa.id }, false)
    expect(item(unlocked)).not.toHaveProperty('locked')
    expect(withLock(plan, { kind: 'item', id: 'gone' }, true)).toBe(plan)
    for (const kind of ['room', 'wall', 'structure', 'opening'] as const) {
      const id = { room, wall, structure: column, opening: door }[kind].id
      expect(isLocked(withLock(plan, { kind, id }, true), { kind, id })).toBe(
        true,
      )
    }
  })

  it('a door in a locked room is locked with it; the furniture in the room is not', () => {
    const locked = withLock(plan, { kind: 'room', id: room.id }, true)
    expect(isLocked(locked, { kind: 'opening', id: door.id })).toBe(true)
    expect(isLocked(locked, { kind: 'item', id: sofa.id })).toBe(false)
  })

  it('locks the whole structure at once: rooms, walls, columns, doors and windows', () => {
    expect(isStructureLocked(plan)).toBe(false)
    const locked = withStructureLocked(plan, true)
    expect(isStructureLocked(locked)).toBe(true)
    expect(item(locked)).not.toHaveProperty('locked')
    for (const [kind, id] of [
      ['room', room.id],
      ['wall', wall.id],
      ['structure', column.id],
      ['opening', door.id],
    ] as const)
      expect(isLocked(locked, { kind, id })).toBe(true)
    const open = withStructureLocked(locked, false)
    expect(isStructureLocked(open)).toBe(false)
    expect(open.rooms[0]).not.toHaveProperty('locked')
    // A plan with no structure has nothing to lock.
    expect(isStructureLocked({ ...createEmptyPlan(), items: [sofa] })).toBe(
      false,
    )
  })
})

describe('violatesLocks', () => {
  const lockedSofa = withLock(plan, { kind: 'item', id: sofa.id }, true)
  const withItem = (document: PlanDocument, change: object): PlanDocument => ({
    ...document,
    items: [{ ...item(document), ...change }],
  })

  it('refuses to move, resize, turn, raise or delete what is locked', () => {
    for (const change of [
      { x: 1100 },
      { width: 2100 },
      { rotation: 90 },
      { elevation: 100 },
    ])
      expect(violatesLocks(lockedSofa, withItem(lockedSofa, change))).toBe(true)
    expect(violatesLocks(lockedSofa, { ...lockedSofa, items: [] })).toBe(true)
  })

  it('lets a locked thing be renamed, recoloured, given a product and unlocked', () => {
    for (const change of [
      { name: 'Couch' },
      { color: '#ffffff' },
      { ignoreOverlap: true },
    ])
      expect(violatesLocks(lockedSofa, withItem(lockedSofa, change))).toBe(
        false,
      )
    expect(
      violatesLocks(
        lockedSofa,
        withLock(lockedSofa, { kind: 'item', id: sofa.id }, false),
      ),
    ).toBe(false)
  })

  it('does not hold what the same change unlocks', () => {
    // Unlocked and resized in one step: an item that takes the size of its product on unlocking.
    const { locked: _lock, ...free } = item(lockedSofa)
    expect(
      violatesLocks(lockedSofa, {
        ...lockedSofa,
        items: [{ ...free, width: 2500 }],
      }),
    ).toBe(false)
    // Still locked, it is held.
    expect(
      violatesLocks(lockedSofa, withItem(lockedSofa, { width: 2500 })),
    ).toBe(true)
  })

  it('lets everything else change freely, and new things be added', () => {
    const other = { ...sofa, id: 'other' }
    expect(
      violatesLocks(lockedSofa, {
        ...lockedSofa,
        items: [...lockedSofa.items, other],
      }),
    ).toBe(false)
    expect(violatesLocks(plan, withItem(plan, { x: 1100 }))).toBe(false)
    expect(violatesLocks(lockedSofa, { ...lockedSofa, walls: [] })).toBe(false)
  })

  it('keeps a locked room as it is: its corners, its kind, its doors', () => {
    const locked = withLock(plan, { kind: 'room', id: room.id }, true)
    const moved = {
      ...locked,
      rooms: [
        {
          ...locked.rooms[0],
          points: locked.rooms[0].points.map((p) => ({ ...p, x: p.x + 100 })),
        },
      ],
    }
    expect(violatesLocks(locked, moved)).toBe(true)
    expect(violatesLocks(locked, { ...locked, rooms: [] })).toBe(true)
    // The door in its wall cannot be moved or removed either.
    expect(
      violatesLocks(locked, {
        ...locked,
        openings: [{ ...door, offset: 900 }],
      }),
    ).toBe(true)
    expect(violatesLocks(locked, { ...locked, openings: [] })).toBe(true)
    // Its name can change, and a sofa in it can move.
    expect(
      violatesLocks(locked, {
        ...locked,
        rooms: [{ ...locked.rooms[0], name: 'Bedroom' }],
      }),
    ).toBe(false)
    // Its budget is not its place either.
    expect(
      violatesLocks(locked, {
        ...locked,
        rooms: [
          {
            ...locked.rooms[0],
            budget: { amount: 3_000_000, currency: 'CZK' },
          },
        ],
      }),
    ).toBe(false)
    expect(violatesLocks(locked, withItem(locked, { x: 1500 }))).toBe(false)
  })

  it('is quick to say no when nothing is locked', () => {
    const many = Array.from({ length: 5000 }, (_unused, index) => ({
      ...sofa,
      id: `sofa-${index}`,
    }))
    const large = { ...plan, items: many }
    const changed = {
      ...large,
      items: many.map((entry, index) =>
        index === 7 ? { ...entry, x: 5 } : entry,
      ),
    }
    const started = performance.now()
    for (let round = 0; round < 50; round++)
      expect(violatesLocks(large, changed)).toBe(false)
    expect(performance.now() - started).toBeLessThan(250)
  })
})
