import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createWall,
} from '../plan/factory'
import { createOpening, openingHostLine } from '../plan/openings'
import {
  WALKER_RADIUS,
  isFreeAt,
  moveWalker,
  walkTowards,
  walkWorld,
} from './walk'
import type { Item, OpeningHost, PlanDocument } from '../plan/schema'
import type { WalkObstacleLabel } from './walk'

// Room A: 4 x 3 m from the origin. Room B: beside it, one wall (150 mm) to the right.
const a = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000, name: 'A' })
const b = createRectRoom({
  x: 4150,
  y: 0,
  width: 3000,
  depth: 3000,
  name: 'B',
})
// The right edge of A runs from (4000, 0) to (4000, 3000).
const rightOfA: OpeningHost = {
  kind: 'roomEdge',
  roomId: a.id,
  pointId: a.points[1].id,
}
const twoRooms: PlanDocument = { ...createEmptyPlan(), rooms: [a, b] }

/** The plan with an opening of `type` in the middle of A's right wall (1100 to 1900 along it). */
function withOpening(type: 'door' | 'window' | 'passage'): PlanDocument {
  const line = openingHostLine(twoRooms, rightOfA)
  if (!line) throw new Error('no host line')
  const opening = createOpening(type, rightOfA, 1100, line)
  return {
    ...twoRooms,
    openings: [{ ...opening, width: 800 }],
  }
}

const item = (
  name: string,
  x: number,
  y: number,
  size: Partial<Item> = {},
): Item => ({
  ...createItem({
    kind: 'wardrobe',
    name,
    x,
    y,
    width: 1000,
    depth: 600,
    height: 800,
    color: '#cccccc',
  }),
  ...size,
})

const labelsOf = (labels: readonly WalkObstacleLabel[]) =>
  labels.map((label) => JSON.stringify(label)).sort()

describe('walkTowards', () => {
  it('stops a body’s radius before a wall', () => {
    const world = walkWorld(twoRooms)
    const { end, stop } = walkTowards(
      world,
      { x: 1000, y: 1500 },
      { x: -500, y: 1500 },
    )
    expect(Math.abs(end.x - WALKER_RADIUS)).toBeLessThanOrEqual(20)
    expect(end.y).toBe(1500)
    expect(stop).toEqual({ kind: 'blocked', by: { kind: 'wall' } })
  })

  it('goes through a door into the next room', () => {
    const world = walkWorld(withOpening('door'))
    const to = { x: 5500, y: 1500 }
    expect(walkTowards(world, { x: 2000, y: 1500 }, to)).toEqual({
      end: to,
      stop: null,
    })
  })

  it('goes through a passage too', () => {
    const world = walkWorld(withOpening('passage'))
    const to = { x: 5500, y: 1500 }
    expect(walkTowards(world, { x: 2000, y: 1500 }, to).stop).toBeNull()
  })

  it('a window is wall', () => {
    const world = walkWorld(withOpening('window'))
    const { stop } = walkTowards(
      world,
      { x: 2000, y: 1500 },
      { x: 5500, y: 1500 },
    )
    expect(stop).toEqual({ kind: 'blocked', by: { kind: 'wall' } })
  })

  it('names a narrow passage and its width', () => {
    // A bed above and a wardrobe below the line y = 1500, 400 mm apart.
    const plan = {
      ...twoRooms,
      items: [item('Bed', 2000, 1000), item('Wardrobe', 2000, 2000)],
    }
    const { stop } = walkTowards(
      walkWorld(plan),
      { x: 500, y: 1500 },
      { x: 3500, y: 1500 },
    )
    expect(stop?.kind).toBe('narrow')
    if (stop?.kind !== 'narrow') return
    expect(stop.width).toBe(400)
    expect(labelsOf(stop.between)).toEqual(
      labelsOf([
        { kind: 'item', name: 'Bed' },
        { kind: 'item', name: 'Wardrobe' },
      ]),
    )
  })

  it('a 600 mm passage lets one through', () => {
    const plan = {
      ...twoRooms,
      items: [item('Bed', 2000, 900), item('Wardrobe', 2000, 2100)],
    }
    const to = { x: 3500, y: 1500 }
    expect(walkTowards(walkWorld(plan), { x: 500, y: 1500 }, to)).toEqual({
      end: to,
      stop: null,
    })
  })

  it('says what is in the way when there is no passage', () => {
    const plan = { ...twoRooms, items: [item('Wardrobe', 2000, 1500)] }
    const { stop } = walkTowards(
      walkWorld(plan),
      { x: 500, y: 1500 },
      { x: 3500, y: 1500 },
    )
    expect(stop).toEqual({
      kind: 'blocked',
      by: { kind: 'item', name: 'Wardrobe' },
    })
  })

  it('a rug and a high shelf are not in the way', () => {
    const plan = {
      ...twoRooms,
      items: [
        item('Rug', 1500, 1500, { height: 10 }),
        item('Shelf', 2700, 1500, { elevation: 1800, height: 300 }),
      ],
    }
    const to = { x: 3500, y: 1500 }
    expect(walkTowards(walkWorld(plan), { x: 500, y: 1500 }, to).stop).toBe(
      null,
    )
  })

  it('walks out of what it starts in', () => {
    const plan = { ...twoRooms, items: [item('Bed', 2000, 1500)] }
    const to = { x: 2000, y: 400 }
    expect(walkTowards(walkWorld(plan), { x: 2000, y: 1500 }, to)).toEqual({
      end: to,
      stop: null,
    })
  })
})

describe('walkTowards (review fixes)', () => {
  it('a gap between walls too small to be a way through is wall, not a narrow passage', () => {
    // Two free walls in one line with 170 mm between them (test1: a window by a corner).
    const plan = {
      ...createEmptyPlan(),
      walls: [
        createWall({ a: { x: 0, y: 1000 }, b: { x: 2000, y: 1000 } }),
        createWall({ a: { x: 2170 + 100, y: 1000 }, b: { x: 4000, y: 1000 } }),
      ],
    }
    const { stop } = walkTowards(
      walkWorld(plan),
      { x: 2100, y: 0 },
      { x: 2100, y: 2500 },
    )
    expect(stop).toEqual({ kind: 'blocked', by: { kind: 'wall' } })
  })

  it('an opening between walls of a door’s width is still named, with its width', () => {
    const plan = {
      ...createEmptyPlan(),
      walls: [
        createWall({ a: { x: 0, y: 1000 }, b: { x: 2000, y: 1000 } }),
        createWall({ a: { x: 2400, y: 1000 }, b: { x: 4000, y: 1000 } }),
      ],
    }
    const { stop } = walkTowards(
      walkWorld(plan),
      { x: 2200, y: 0 },
      { x: 2200, y: 2500 },
    )
    expect(stop?.kind).toBe('narrow')
  })

  it('a walker a little too close to a wall is still stopped by it', () => {
    // Looking around turns the eye about a point 10 mm ahead: it may end up to 20 mm nearer a wall.
    const { end, stop } = walkTowards(
      walkWorld(twoRooms),
      { x: 235, y: 1500 },
      { x: -500, y: 1500 },
    )
    expect(end).toEqual({ x: 235, y: 1500 })
    expect(stop).toEqual({ kind: 'blocked', by: { kind: 'wall' } })
  })

  it('a window down to the floor is wall', () => {
    const plan = withOpening('window')
    const floorLength = {
      ...plan,
      openings: plan.openings.map((opening) => ({
        ...opening,
        sillHeight: 0,
        height: 2400,
      })),
    }
    const { stop } = walkTowards(
      walkWorld(floorLength),
      { x: 2000, y: 1500 },
      { x: 5500, y: 1500 },
    )
    expect(stop?.kind).toBe('blocked')
  })
})

describe('moveWalker', () => {
  it('does not slip through a wall it is a little too close to', () => {
    const world = walkWorld(twoRooms)
    let at = { x: 235, y: 1500 }
    for (let i = 0; i < 10; i++) at = moveWalker(world, at, { x: -40, y: 0 })
    expect(at.x).toBeGreaterThanOrEqual(WALKER_RADIUS - 1)
  })

  it('slides along a wall', () => {
    const world = walkWorld(twoRooms)
    const end = moveWalker(world, { x: 270, y: 1500 }, { x: -40, y: 40 })
    expect(end.x).toBeGreaterThanOrEqual(WALKER_RADIUS - 1)
    expect(Math.abs(end.y - 1540)).toBeLessThanOrEqual(1)
  })

  it('moves freely where nothing is near', () => {
    const world = walkWorld(twoRooms)
    expect(moveWalker(world, { x: 2000, y: 1500 }, { x: 30, y: -40 })).toEqual({
      x: 2030,
      y: 1460,
    })
  })
})

describe('isFreeAt', () => {
  it('is false close to a wall and true a body’s radius from it', () => {
    const world = walkWorld(twoRooms)
    expect(isFreeAt(world, { x: 100, y: 1500 })).toBe(false)
    expect(isFreeAt(world, { x: 300, y: 1500 })).toBe(true)
  })
})
