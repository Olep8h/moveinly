import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createPolygonRoom, createRectRoom } from './factory'
import { linkedEdges, moveRoomEdge, shiftEdge } from './roomEdges'
import type { PlanDocument } from './schema'

// Two rooms side by side, one wall (150 mm) apart: A is 4 x 3 m, B to its right is 3 x 3 m.
const a = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000, name: 'A' })
const b = createRectRoom({ x: 4150, y: 0, width: 3000, depth: 3000, name: 'B' })
const plan: PlanDocument = { ...createEmptyPlan(), rooms: [a, b] }
/** A's right edge starts at its second point; B's left edge at its fourth. */
const aRight = a.points[1].id
const bLeft = b.points[3].id

const copyPoint = <T extends { x: number; y: number }>(
  at: { x: number; y: number },
  like: T,
): T => ({ ...like, ...at })
const xy = (points: ReadonlyArray<{ x: number; y: number }>) =>
  points.map(({ x, y }) => [x, y])
const roomOf = (p: PlanDocument, id: string) => {
  const room = p.rooms.find((entry) => entry.id === id)
  if (!room) throw new Error('room not found')
  return room
}

describe('shiftEdge', () => {
  it('moves an edge across itself, its ends sliding along the neighbouring edges', () => {
    const moved = shiftEdge(a.points, 1, { x: 500, y: 80 }, copyPoint)
    expect(moved && xy(moved)).toEqual([
      [0, 0],
      [4500, 0],
      [4500, 3000],
      [0, 3000],
    ])
  })

  it('keeps the angles of a room that is not a rectangle', () => {
    // A trapezium: the right edge is vertical, the top edge slopes.
    const room = createPolygonRoom({
      points: [
        { x: 0, y: 0 },
        { x: 4000, y: 1000 },
        { x: 4000, y: 3000 },
        { x: 0, y: 3000 },
      ],
    })
    const moved = shiftEdge(room.points, 1, { x: -2000, y: 0 }, copyPoint)
    // The top end slides down the slope: at x = 2000 the slope is at y = 500.
    expect(moved && xy(moved)).toEqual([
      [0, 0],
      [2000, 500],
      [2000, 3000],
      [0, 3000],
    ])
  })

  it('steps sideways where the neighbouring edge runs the same way', () => {
    // A corner in the middle of the top wall: moving the right half of it makes a jog.
    const room = createPolygonRoom({
      points: [
        { x: 0, y: 0 },
        { x: 2000, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 3000 },
        { x: 0, y: 3000 },
      ],
    })
    const moved = shiftEdge(room.points, 1, { x: 0, y: -300 }, (at, like) => ({
      ...like,
      ...at,
      id: 'new',
    }))
    expect(moved && xy(moved)).toEqual([
      [0, 0],
      [2000, 0],
      [2000, -300],
      [4000, -300],
      [4000, 3000],
      [0, 3000],
    ])
    // The moved edge keeps its start point, so whatever is hosted on it stays on it.
    expect(moved?.map((point) => point.id)[2]).toBe(room.points[1].id)
    expect(moved?.map((point) => point.id)[1]).toBe('new')
  })
})

describe('linkedEdges', () => {
  it('finds the edge of the neighbour on the other side of the wall', () => {
    expect(linkedEdges(plan, a.id, aRight)).toEqual([
      { roomId: a.id, pointId: aRight },
      { roomId: b.id, pointId: bLeft },
    ])
  })

  it('finds none for an outer wall, a room too far away, or one that only meets at a corner', () => {
    expect(linkedEdges(plan, a.id, a.points[0].id)).toHaveLength(1)
    const far = createRectRoom({ x: 4400, y: 0, width: 3000, depth: 3000 })
    expect(
      linkedEdges({ ...plan, rooms: [a, far] }, a.id, aRight),
    ).toHaveLength(1)
    const diagonal = createRectRoom({
      x: 4150,
      y: 3150,
      width: 3000,
      depth: 3000,
    })
    expect(
      linkedEdges({ ...plan, rooms: [a, diagonal] }, a.id, aRight),
    ).toHaveLength(1)
  })

  it('follows the wall through every room along it', () => {
    // C is under A and also against B, which is taller here.
    const tall = createRectRoom({ x: 4150, y: 0, width: 3000, depth: 6150 })
    const c = createRectRoom({ x: 0, y: 3150, width: 4000, depth: 3000 })
    const linked = linkedEdges({ ...plan, rooms: [a, tall, c] }, a.id, aRight)
    expect(linked.map((edge) => edge.roomId)).toEqual([a.id, tall.id, c.id])
  })
})

describe('moveRoomEdge', () => {
  it('moves the wall between two rooms: one grows, the other shrinks', () => {
    const moved = moveRoomEdge(plan, a.id, aRight, { x: 500, y: 0 })
    if (!moved) throw new Error('edge was not moved')
    expect(xy(roomOf(moved, a.id).points)).toEqual([
      [0, 0],
      [4500, 0],
      [4500, 3000],
      [0, 3000],
    ])
    expect(xy(roomOf(moved, b.id).points)).toEqual([
      [4650, 0],
      [7150, 0],
      [7150, 3000],
      [4650, 3000],
    ])
  })

  it('moves an outer wall on its own', () => {
    const moved = moveRoomEdge(plan, a.id, a.points[3].id, { x: -700, y: 0 })
    expect(moved && roomOf(moved, a.id).points[0].x).toBe(-700)
    expect(moved && roomOf(moved, b.id)).toBe(b)
  })

  it('refuses a move that would turn a room inside out or leave it without a side', () => {
    expect(moveRoomEdge(plan, a.id, aRight, { x: 3100, y: 0 })).toBeNull()
    expect(moveRoomEdge(plan, a.id, aRight, { x: -4000, y: 0 })).toBeNull()
    expect(moveRoomEdge(plan, a.id, 'missing', { x: 100, y: 0 })).toBeNull()
  })

  it('returns the same plan when the move is along the wall only', () => {
    expect(moveRoomEdge(plan, a.id, aRight, { x: 0, y: 400 })).toBe(plan)
  })
})
