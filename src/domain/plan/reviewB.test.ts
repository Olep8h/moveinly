// Cases found by the review of the shared-wall work (2026-11-14).
import { describe, expect, it } from 'vitest'
import { polygonArea, signedArea } from '../geometry/polygon'
import {
  createEmptyPlan,
  createPolygonRoom,
  createRectRoom,
  createWall,
} from './factory'
import { parsePlan } from './migrations'
import { moveRoomEdge } from './roomEdges'
import { mergeRooms, mergeableNeighbours, splitRoomByWall } from './roomSplit'
import { joinWallEnd, wallFaces } from './wallJoin'
import type { PlanDocument } from './schema'

const xy = (points: ReadonlyArray<{ x: number; y: number }>) =>
  points.map(({ x, y }) => `${x},${y}`).join(' ')

describe('joining a wall to the face it meets first', () => {
  const room = createRectRoom({ x: 0, y: 0, width: 6000, depth: 4000 })
  const partition = createWall({
    a: { x: 3000, y: 1000 },
    b: { x: 3000, y: 3000 },
  })
  const plan = { ...createEmptyPlan(), rooms: [room], walls: [partition] }
  const faces = wallFaces(plan)

  it('ends on the inner face of a room wall, also when released inside that wall', () => {
    // The bottom wall is y 4000..4150: a release nearer its outer face still ends on the inner one.
    expect(
      joinWallEnd(faces, { x: 2000, y: 0 }, { x: 2000, y: 4120 }, 120),
    ).toEqual({ x: 2000, y: 4000 })
  })

  it('ends on the near face of a partition met head on', () => {
    expect(
      joinWallEnd(faces, { x: 0, y: 2000 }, { x: 3000, y: 2000 }, 120),
    ).toEqual({ x: 2950, y: 2000 })
  })

  it('starts on the inside of a room wall when the press is anywhere in that wall', () => {
    expect(joinWallEnd(faces, null, { x: 2000, y: -100 }, 120)).toEqual({
      x: 2000,
      y: 0,
    })
  })
})

describe('joining rooms: more shapes', () => {
  const a = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000, name: 'A' })

  it('joins a room drawn the other way round', () => {
    const b = createPolygonRoom({
      points: [
        { x: 4150, y: 0 },
        { x: 4150, y: 3000 },
        { x: 7150, y: 3000 },
        { x: 7150, y: 0 },
      ],
    })
    const plan = { ...createEmptyPlan(), rooms: [a, b] }
    const [candidate] = mergeableNeighbours(plan, a.id)
    const merged = mergeRooms(plan, a.id, candidate.pointId, b.id)
    expect(merged && polygonArea(merged.plan.rooms[0].points)).toBe(7150 * 3000)
    expect(merged?.plan.rooms[0].points).toHaveLength(4)
  })

  it('keeps a railing a railing and a wall a wall where the two meet in a line', () => {
    const loggia = createRectRoom({ x: 4150, y: 0, width: 1500, depth: 3000 })
    const b = {
      ...loggia,
      points: loggia.points.map((point, index) =>
        index === 2 ? { ...point, boundary: 'railing' as const } : point,
      ),
    }
    const plan = { ...createEmptyPlan(), rooms: [a, b] }
    const merged = mergeRooms(plan, a.id, a.points[1].id, b.id)
    if (!merged) throw new Error('rooms were not merged')
    const [whole] = merged.plan.rooms
    // The bottom side: B's part is a railing, A's part is still a wall.
    const railings = whole.points.filter(
      (point) => point.boundary === 'railing',
    )
    expect(railings).toHaveLength(1)
    const index = whole.points.indexOf(railings[0])
    const next = whole.points[(index + 1) % whole.points.length]
    expect(Math.abs(next.x - railings[0].x)).toBeLessThanOrEqual(1650)
    expect(() => parsePlan(merged.plan)).not.toThrow()
  })

  it('gives the room back after a slanted cut', () => {
    const room = createRectRoom({ x: 0, y: 0, width: 6000, depth: 4000 })
    const wall = createWall({ a: { x: 1000, y: 0 }, b: { x: 5000, y: 4000 } })
    const split = splitRoomByWall(
      { ...createEmptyPlan(), rooms: [room], walls: [wall] },
      wall.id,
      'x',
    )
    if (!split) throw new Error('room was not split')
    const [candidate] = mergeableNeighbours(split.plan, split.keptRoomId)
    const merged = mergeRooms(split.plan, split.keptRoomId, candidate.pointId)
    if (!merged) throw new Error('rooms were not merged')
    const [whole] = merged.plan.rooms
    expect(whole.points).toHaveLength(4)
    expect(polygonArea(whole.points)).toBe(6000 * 4000)
    expect(
      whole.points.every((point) => point.wallThickness === undefined),
    ).toBe(true)
  })

  it('takes away the whole wall when the neighbour has a corner in the middle of it', () => {
    const b = createPolygonRoom({
      points: [
        { x: 4150, y: 0 },
        { x: 7000, y: 0 },
        { x: 7000, y: 3000 },
        { x: 4150, y: 3000 },
        { x: 4150, y: 1500 },
      ],
    })
    const plan = { ...createEmptyPlan(), rooms: [a, b] }
    const merged = mergeRooms(plan, a.id, a.points[1].id, b.id)
    expect(merged && xy(merged.plan.rooms[0].points)).not.toContain('4000,1500')
    expect(merged && polygonArea(merged.plan.rooms[0].points)).toBe(7000 * 3000)
  })
})

describe('moving a shared wall: more shapes', () => {
  const a = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })

  it('moves a wall whose other face has a corner in the middle', () => {
    const b = createPolygonRoom({
      points: [
        { x: 4150, y: 0 },
        { x: 7000, y: 0 },
        { x: 7000, y: 3000 },
        { x: 4150, y: 3000 },
        { x: 4150, y: 1500 },
      ],
    })
    const plan: PlanDocument = { ...createEmptyPlan(), rooms: [a, b] }
    const moved = moveRoomEdge(plan, a.id, a.points[1].id, { x: 300, y: 0 })
    if (!moved) throw new Error('wall was not moved')
    expect(xy(moved.rooms[0].points)).toBe('0,0 4300,0 4300,3000 0,3000')
    // The corner in the middle moves with the wall: no step appears.
    expect(xy(moved.rooms[1].points)).toBe(
      '4450,0 7000,0 7000,3000 4450,3000 4450,1500',
    )
  })

  it('refuses to push a wall past the end of the wall it slides along', () => {
    // An L-shaped room: the inner edge (4000,2000)-(2000,2000) cannot go below y = 4000.
    const lShaped = createPolygonRoom({
      points: [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 2000 },
        { x: 2000, y: 2000 },
        { x: 2000, y: 4000 },
        { x: 0, y: 4000 },
      ],
    })
    const plan = { ...createEmptyPlan(), rooms: [lShaped] }
    expect(
      moveRoomEdge(plan, lShaped.id, lShaped.points[2].id, { x: 0, y: 2500 }),
    ).toBeNull()
    expect(
      moveRoomEdge(plan, lShaped.id, lShaped.points[2].id, { x: 0, y: 1500 }),
    ).not.toBeNull()
  })
})

describe('dividing a room: parts too small to be rooms', () => {
  const room = createRectRoom({ x: 0, y: 0, width: 6000, depth: 4000 })
  const splitAt = (x: number, thickness: number) => {
    const wall = {
      ...createWall({ a: { x, y: 0 }, b: { x, y: 4000 } }),
      thickness,
    }
    return splitRoomByWall(
      { ...createEmptyPlan(), rooms: [room], walls: [wall] },
      wall.id,
      'x',
    )
  }

  it('does not divide when a part would be thinner than the wall, or inside out', () => {
    expect(splitAt(40, 100)).toBeNull()
    expect(splitAt(60, 100)).toBeNull()
    expect(splitAt(400, 1000)).toBeNull()
  })

  it('still divides off a narrow room that is a room', () => {
    const split = splitAt(900, 100)
    expect(split?.plan.rooms.every((r) => signedArea(r.points) > 0)).toBe(true)
  })
})
