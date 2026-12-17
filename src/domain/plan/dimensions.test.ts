import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createWall,
} from './factory'
import { createOpening, openingHostLine } from './openings'
import {
  outerDimensions,
  roomDimensions,
  roomOpenings,
  wallDimensions,
} from './dimensions'
import type { OpeningHost, PlanDocument } from './schema'

/** Two rooms side by side, one wall (150) between them. */
function twoRooms(): PlanDocument {
  const left = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
  const right = createRectRoom({ x: 4150, y: 0, width: 2000, depth: 3000 })
  return { ...createEmptyPlan(), wallThickness: 150, rooms: [left, right] }
}

function withOpening(
  plan: PlanDocument,
  type: 'door' | 'window' | 'passage',
  host: OpeningHost,
  offset: number,
  width: number,
): PlanDocument {
  const line = openingHostLine(plan, host)
  if (!line) throw new Error('no host')
  const opening = { ...createOpening(type, host, offset, line), width }
  return { ...plan, openings: [...plan.openings, opening] }
}

/** The edge of a room whose middle is at this point. */
function edgeAt(plan: PlanDocument, room: number, x: number, y: number) {
  const found = roomDimensions(plan, plan.rooms[room].id).find(
    (line) =>
      Math.abs((line.start.x + line.end.x) / 2 - x) < 1 &&
      Math.abs((line.start.y + line.end.y) / 2 - y) < 1,
  )
  if (!found) throw new Error(`no edge at ${x}, ${y}`)
  return found
}

describe('roomDimensions', () => {
  it('gives every side of a room with its length and the way out of the room', () => {
    const plan = twoRooms()
    const lines = roomDimensions(plan, plan.rooms[0].id)
    expect(lines).toHaveLength(4)
    expect(lines.map((line) => line.length).sort()).toEqual([
      3000, 3000, 4000, 4000,
    ])
    const top = edgeAt(plan, 0, 2000, 0)
    expect(top.outward).toEqual({ x: 0, y: -1 })
    expect(top.thickness).toBe(150)
    // Nothing in the wall: one stretch, the side itself.
    expect(top.stops).toEqual([0, 4000])
  })

  it('cuts a side at its window: the corner, the window, the corner', () => {
    const base = twoRooms()
    const room = base.rooms[0]
    const top = edgeAt(base, 0, 2000, 0)
    const plan = withOpening(
      base,
      'window',
      { kind: 'roomEdge', roomId: room.id, pointId: top.pointId },
      1000,
      1200,
    )
    const line = edgeAt(plan, 0, 2000, 0)
    expect(line.stops).toEqual([0, 1000, 2200, 4000])
    expect(line.openingIds).toEqual([plan.openings[0].id])
  })

  it('shows a door of the neighbour in the shared wall, measured from this room', () => {
    const base = twoRooms()
    const shared = edgeAt(base, 1, 4150, 1500)
    const plan = withOpening(
      base,
      'door',
      {
        kind: 'roomEdge',
        roomId: base.rooms[1].id,
        pointId: shared.pointId,
      },
      200,
      800,
    )
    const own = edgeAt(plan, 1, 4150, 1500)
    const other = edgeAt(plan, 0, 4000, 1500)
    expect(own.stops).toHaveLength(4)
    // The two rooms run along the wall in opposite directions: the same door, from the other end.
    const mirrored = [...own.stops].reverse().map((stop) => 3000 - stop)
    expect([own.stops, mirrored]).toContainEqual(other.stops)
    expect(other.openingIds).toEqual([plan.openings[0].id])
  })

  it('leaves out stretches of nothing: an opening right at the corner', () => {
    const base = twoRooms()
    const top = edgeAt(base, 0, 2000, 0)
    const plan = withOpening(
      base,
      'passage',
      { kind: 'roomEdge', roomId: base.rooms[0].id, pointId: top.pointId },
      0,
      900,
    )
    expect(edgeAt(plan, 0, 2000, 0).stops).toEqual([0, 900, 4000])
  })

  it('cuts a side where a partition meets it, on both faces of the partition', () => {
    const base = twoRooms()
    const wall = createWall({
      a: { x: 1500, y: 0 },
      b: { x: 1500, y: 2000 },
      thickness: 100,
    })
    const plan = { ...base, walls: [wall] }
    expect(edgeAt(plan, 0, 2000, 0).stops).toEqual([0, 1450, 1550, 4000])
    // Its other end stands free, and it runs along neither side wall.
    expect(edgeAt(plan, 0, 2000, 3000).stops).toEqual([0, 4000])
    expect(edgeAt(plan, 0, 0, 1500).stops).toEqual([0, 3000])
  })

  it('is empty for a room that is not there', () => {
    expect(roomDimensions(twoRooms(), 'nope')).toEqual([])
  })
})

describe('wallDimensions', () => {
  it('measures a partition along its middle, with the door in it', () => {
    const base = twoRooms()
    const wall = createWall({
      a: { x: 1000, y: 0 },
      b: { x: 1000, y: 2000 },
      thickness: 100,
    })
    const plan = withOpening(
      { ...base, walls: [wall] },
      'door',
      { kind: 'wall', wallId: wall.id },
      500,
      700,
    )
    const line = wallDimensions(plan, wall.id)
    expect(line?.length).toBe(2000)
    expect(line?.stops).toEqual([0, 500, 1200, 2000])
    // Half of the wall is on either side of its middle line.
    expect(line?.thickness).toBe(50)
  })
})

describe('outerDimensions', () => {
  it('measures the flat over its outer walls, not the furniture outside', () => {
    const plan = twoRooms()
    const item = {
      ...createItem({
        kind: 'sofa',
        name: '',
        width: 1000,
        depth: 1000,
        height: 800,
        color: '#aabbcc',
        x: 20_000,
        y: 0,
      }),
    }
    expect(outerDimensions({ ...plan, items: [item] })).toEqual({
      minX: -150,
      minY: -150,
      maxX: 6300,
      maxY: 3150,
    })
  })

  it('is null while nothing is built', () => {
    expect(outerDimensions(createEmptyPlan())).toBeNull()
  })
})

describe('roomOpenings', () => {
  it('names each door and window of the room once, in the order of its sides', () => {
    const base = twoRooms()
    const room = base.rooms[0]
    const edges = roomDimensions(base, room.id)
    const second = withOpening(
      base,
      'window',
      { kind: 'roomEdge', roomId: room.id, pointId: edges[1].pointId },
      300,
      600,
    )
    const plan = withOpening(
      second,
      'door',
      { kind: 'roomEdge', roomId: room.id, pointId: edges[0].pointId },
      300,
      800,
    )
    expect(roomOpenings(plan, room.id).map((opening) => opening.type)).toEqual([
      'door',
      'window',
    ])
  })

  it('counts the openings of a partition inside the room', () => {
    const base = twoRooms()
    const wall = createWall({
      a: { x: 1000, y: 0 },
      b: { x: 1000, y: 2000 },
      thickness: 100,
    })
    const plan = withOpening(
      { ...base, walls: [wall] },
      'door',
      { kind: 'wall', wallId: wall.id },
      500,
      700,
    )
    expect(roomOpenings(plan, plan.rooms[0].id)).toHaveLength(1)
    expect(roomOpenings(plan, plan.rooms[1].id)).toHaveLength(0)
  })
})
