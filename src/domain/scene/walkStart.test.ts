import { describe, expect, it } from 'vitest'
import { polygonContainsPoint, polygonEdges } from '../geometry/polygon'
import { distanceToSegment } from '../geometry/segment'
import {
  createEmptyPlan,
  createItem,
  createPolygonRoom,
  createRectRoom,
} from '../plan/factory'
import { createOpening, openingHostLine } from '../plan/openings'
import { isFreeAt, walkWorld } from './walk'
import { roomAtPoint, roomEntry, walkStart } from './walkStart'
import type { Opening, PlanDocument, Room } from '../plan/schema'

// A hall (2 x 1.5 m) at the origin; a living room to its right, one wall (150 mm) away; a balcony below it.
const hall = createRectRoom({
  x: 0,
  y: 0,
  width: 2000,
  depth: 1500,
  name: 'Hall',
})
const living = createRectRoom({
  x: 2150,
  y: 0,
  width: 4000,
  depth: 3000,
  name: 'Living',
})
const balcony: Room = {
  ...createRectRoom({
    x: 2150,
    y: 3150,
    width: 4000,
    depth: 1200,
    name: 'Balcony',
  }),
  kind: 'balcony',
}
const rooms = { ...createEmptyPlan(), rooms: [hall, living, balcony] }

/**
 * An opening in `room`'s edge starting at point `edge`, `offset` along it. Edges of a rectangle:
 * 0 top (left to right), 1 right (down), 2 bottom (right to left), 3 left (up).
 */
function opening(
  plan: PlanDocument,
  room: Room,
  edge: number,
  offset: number,
  extra: Partial<Opening> = {},
): Opening {
  const host = {
    kind: 'roomEdge' as const,
    roomId: room.id,
    pointId: room.points[edge].id,
  }
  const line = openingHostLine(plan, host)
  if (!line) throw new Error('no host line')
  return { ...createOpening('door', host, offset, line), ...extra } as Opening
}

const withOpenings = (
  plan: PlanDocument,
  openings: Opening[],
): PlanDocument => ({
  ...plan,
  openings,
})

const near = (value: number, expected: number, slack = 1) =>
  expect(Math.abs(value - expected)).toBeLessThanOrEqual(slack)

describe('walkStart', () => {
  it('is null for an empty plan', () => {
    const plan = createEmptyPlan()
    expect(walkStart(plan, walkWorld(plan))).toBeNull()
  })

  it('starts at the entrance door of the smallest room, looking in', () => {
    const plan = withOpenings(rooms, [
      // The living room's own door out, the balcony door, and the hall's door out (top, 600 to 1400).
      opening(rooms, living, 0, 1000),
      opening(rooms, living, 2, 1000),
      opening(rooms, hall, 0, 600),
    ])
    const pose = walkStart(plan, walkWorld(plan))
    near(pose?.position.x ?? NaN, 1000)
    near(pose?.position.y ?? NaN, 600)
    near(pose?.heading.x ?? NaN, 0, 1e-9)
    near(pose?.heading.y ?? NaN, 1, 1e-9)
  })

  it('prefers the wider of two entrance doors, then the first by id', () => {
    // The hall's left edge runs up, from (0, 1500) to (0, 0): offset 300 puts the door's middle at y = 750.
    const wide = opening(rooms, hall, 3, 300, { id: 'b', width: 900 })
    const narrow = opening(rooms, hall, 0, 600, { id: 'a', width: 800 })
    const wider = walkStart(
      withOpenings(rooms, [narrow, wide]),
      walkWorld(withOpenings(rooms, [narrow, wide])),
    )
    near(wider?.position.x ?? NaN, 600)
    near(wider?.position.y ?? NaN, 750)

    const same = { ...wide, width: 800 }
    const plan = withOpenings(rooms, [same, narrow])
    const first = walkStart(plan, walkWorld(plan))
    near(first?.position.y ?? NaN, 600)
  })

  it('a balcony door is not an entrance: the living room’s inner point', () => {
    const plan = withOpenings(rooms, [opening(rooms, living, 2, 1000)])
    const pose = walkStart(plan, walkWorld(plan))
    expect(pose).not.toBeNull()
    if (!pose) return
    expect(roomAtPoint(plan, pose.position)?.id).toBe(living.id)
    const toWalls = Math.min(
      ...polygonEdges(living.points).map((edge) =>
        distanceToSegment(pose.position, edge),
      ),
    )
    expect(toWalls).toBeGreaterThan(1000)
    // Along its longest side, the 4 m one.
    near(Math.abs(pose.heading.x), 1, 1e-9)
  })

  it('without doors, starts in the largest room', () => {
    const pose = walkStart(rooms, walkWorld(rooms))
    expect(roomAtPoint(rooms, pose?.position ?? { x: 0, y: 0 })?.id).toBe(
      living.id,
    )
  })

  it('an L-shaped room’s point is inside it', () => {
    const l = createPolygonRoom({
      points: [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 1000 },
        { x: 1000, y: 1000 },
        { x: 1000, y: 4000 },
        { x: 0, y: 4000 },
      ],
    })
    const plan = { ...createEmptyPlan(), rooms: [l] }
    const pose = walkStart(plan, walkWorld(plan))
    expect(
      polygonContainsPoint(l.points, pose?.position ?? { x: -1, y: -1 }),
    ).toBe(true)
  })

  it('moves in until a person can stand there', () => {
    const chair = createItem({
      kind: 'chair',
      name: 'Chair',
      x: 1000,
      y: 600,
      width: 500,
      depth: 500,
      height: 900,
      color: '#cccccc',
    })
    const plan = {
      ...withOpenings(rooms, [opening(rooms, hall, 0, 600)]),
      items: [chair],
    }
    const world = walkWorld(plan)
    const pose = walkStart(plan, world)
    expect(pose?.position.y ?? 0).toBeGreaterThan(600)
    expect(isFreeAt(world, pose?.position ?? { x: 0, y: 0 })).toBe(true)
  })
})

describe('walkStart (review fixes)', () => {
  it('never moves the start through a wall into the next room', () => {
    // A hall 1.2 m deep with a 600 mm wardrobe against its far wall, right where the start would be.
    const shallow = createRectRoom({
      x: 0,
      y: 0,
      width: 2000,
      depth: 1200,
      name: 'Hall',
    })
    const next = createRectRoom({
      x: 0,
      y: 1350,
      width: 2000,
      depth: 2000,
      name: 'Living',
    })
    const base = { ...createEmptyPlan(), rooms: [shallow, next] }
    const wardrobe = createItem({
      kind: 'wardrobe',
      name: 'Wardrobe',
      x: 1000,
      y: 900,
      width: 1000,
      depth: 600,
      height: 2000,
      color: '#cccccc',
    })
    const plan = {
      ...withOpenings(base, [opening(base, shallow, 0, 600)]),
      items: [wardrobe],
    }
    const world = walkWorld(plan)
    const pose = walkStart(plan, world)
    expect(roomAtPoint(plan, pose?.position ?? { x: -1, y: -1 })?.id).toBe(
      shallow.id,
    )
    expect(isFreeAt(world, pose?.position ?? { x: -1, y: -1 })).toBe(true)
  })
})

describe('roomEntry', () => {
  it('comes in through the shared door nearest, a step inside', () => {
    // The hall's right edge (2000, 0) -> (2000, 1500): a door from 300 to 1100, its middle at y = 700.
    const plan = withOpenings(rooms, [
      opening(rooms, hall, 1, 300),
      opening(rooms, living, 0, 1000),
    ])
    const pose = roomEntry(plan, walkWorld(plan), living.id, {
      x: 1000,
      y: 700,
    })
    near(pose?.position.x ?? NaN, 2750, 50)
    near(pose?.position.y ?? NaN, 700)
    near(pose?.heading.x ?? NaN, 1, 1e-9)
  })

  it('a room without doors gets its inner point', () => {
    const pose = roomEntry(rooms, walkWorld(rooms), hall.id, {
      x: 5000,
      y: 1000,
    })
    expect(roomAtPoint(rooms, pose?.position ?? { x: -1, y: -1 })?.id).toBe(
      hall.id,
    )
  })

  it('is null for a room that is not there', () => {
    expect(
      roomEntry(rooms, walkWorld(rooms), 'nope', { x: 0, y: 0 }),
    ).toBeNull()
  })
})

describe('roomAtPoint', () => {
  it('finds the room around a point, none on a wall or outside', () => {
    expect(roomAtPoint(rooms, { x: 1000, y: 700 })?.id).toBe(hall.id)
    expect(roomAtPoint(rooms, { x: 2075, y: 700 })).toBeNull()
    expect(roomAtPoint(rooms, { x: -500, y: 700 })).toBeNull()
  })

  it('the room drawn last wins where two overlap', () => {
    const over = createRectRoom({ x: 500, y: 500, width: 500, depth: 500 })
    const plan = { ...rooms, rooms: [...rooms.rooms, over] }
    expect(roomAtPoint(plan, { x: 700, y: 700 })?.id).toBe(over.id)
  })
})
