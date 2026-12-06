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
import { roomAtPoint, roomEntry, viewHeading, walkStart } from './walkStart'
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

  it('starts at the entrance door of the smallest room, looking to its farthest corner', () => {
    const plan = withOpenings(rooms, [
      // The living room's own door out, the balcony door, and the hall's door out (top, 600 to 1400).
      opening(rooms, living, 0, 1000),
      opening(rooms, living, 2, 1000),
      opening(rooms, hall, 0, 600),
    ])
    const pose = walkStart(plan, walkWorld(plan))
    near(pose?.position.x ?? NaN, 1000)
    near(pose?.position.y ?? NaN, 600)
    // The empty hall's farthest point from (1000, 600) is a bottom corner, (2000, 1500) first.
    near(pose?.heading.x ?? NaN, 1000 / Math.hypot(1000, 900), 1e-9)
    near(pose?.heading.y ?? NaN, 900 / Math.hypot(1000, 900), 1e-9)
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
    // Standing back by a wall (there is no furniture to look at), towards a corner, not along a wall.
    expect(toWalls).toBeGreaterThanOrEqual(450)
    expect(Math.abs(pose.heading.x)).toBeGreaterThan(0.5)
    expect(Math.abs(pose.heading.y)).toBeGreaterThan(0.3)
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

describe('viewHeading', () => {
  const sofa = (x: number, y: number) =>
    createItem({
      kind: 'sofa',
      name: 'Sofa',
      x,
      y,
      width: 2000,
      depth: 900,
      height: 800,
      color: '#cccccc',
    })

  it('looks at the centre of the room’s furniture', () => {
    // Standing by the living room's top wall, the furniture in its bottom left part.
    const plan = { ...rooms, items: [sofa(3000, 2400), sofa(3400, 1800)] }
    const heading = viewHeading(
      plan,
      living,
      { x: 5000, y: 400 },
      { x: 0, y: -1 },
    )
    const to = { x: 3200 - 5000, y: 2100 - 400 }
    near(heading.x, to.x / Math.hypot(to.x, to.y), 1e-9)
    near(heading.y, to.y / Math.hypot(to.x, to.y), 1e-9)
  })

  it('an empty room: towards its farthest point', () => {
    const heading = viewHeading(
      rooms,
      living,
      { x: 2500, y: 400 },
      { x: 0, y: -1 },
    )
    // The farthest corner of the living room (2150..6150, 0..3000) is (6150, 3000).
    const to = { x: 6150 - 2500, y: 3000 - 400 }
    near(heading.x, to.x / Math.hypot(to.x, to.y), 1e-9)
    near(heading.y, to.y / Math.hypot(to.x, to.y), 1e-9)
  })

  it('furniture less than a metre away: towards the farthest point', () => {
    const plan = { ...rooms, items: [sofa(2900, 1000)] }
    const heading = viewHeading(
      plan,
      living,
      { x: 2700, y: 600 },
      { x: 0, y: -1 },
    )
    const to = { x: 6150 - 2700, y: 3000 - 600 }
    near(heading.x, to.x / Math.hypot(to.x, to.y), 1e-9)
  })

  it('furniture of another room does not count', () => {
    const plan = { ...rooms, items: [sofa(1000, 700)] }
    const heading = viewHeading(
      plan,
      living,
      { x: 2500, y: 400 },
      { x: 0, y: -1 },
    )
    expect(heading.x).toBeGreaterThan(0)
  })
})

describe('walkStart without an entrance', () => {
  it('stands back by a wall of the room, looking across it at its furniture', () => {
    const sofa = createItem({
      kind: 'sofa',
      name: 'Sofa',
      x: 4150,
      y: 1700,
      width: 2000,
      depth: 900,
      height: 800,
      color: '#cccccc',
    })
    const plan = { ...rooms, items: [sofa] }
    const pose = walkStart(plan, walkWorld(plan))
    if (!pose) throw new Error('no start')
    expect(roomAtPoint(plan, pose.position)?.id).toBe(living.id)
    const to = { x: sofa.x - pose.position.x, y: sofa.y - pose.position.y }
    expect(Math.hypot(to.x, to.y)).toBeGreaterThanOrEqual(1000)
    const toWalls = Math.min(
      ...polygonEdges(living.points).map((edge) =>
        distanceToSegment(pose.position, edge),
      ),
    )
    expect(toWalls).toBeLessThanOrEqual(700)
    const along =
      (to.x * pose.heading.x + to.y * pose.heading.y) / Math.hypot(to.x, to.y)
    expect(along).toBeGreaterThan(0.99)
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
    // Into the room, at its farthest corner (6150, 3000).
    const to = { x: 6150 - (pose?.position.x ?? 0), y: 3000 - 700 }
    near(pose?.heading.x ?? NaN, to.x / Math.hypot(to.x, to.y), 0.01)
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
