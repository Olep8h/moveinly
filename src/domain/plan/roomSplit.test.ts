import { describe, expect, it } from 'vitest'
import { polygonArea } from '../geometry/polygon'
import {
  createEmptyPlan,
  createPolygonRoom,
  createRectRoom,
  createWall,
} from './factory'
import { parsePlan } from './migrations'
import { createOpening, openingHostLine, pointOnHost } from './openings'
import { mergeRooms, mergeableNeighbours, splitRoomByWall } from './roomSplit'
import type { Opening, OpeningHost, PlanDocument } from './schema'

// A 6 x 4 m room with a partition across it at x = 2000 (100 mm thick).
const room = createRectRoom({
  x: 0,
  y: 0,
  width: 6000,
  depth: 4000,
  name: 'Living',
})
const wall = createWall({ a: { x: 2000, y: 0 }, b: { x: 2000, y: 4000 } })
const plan: PlanDocument = {
  ...createEmptyPlan(),
  rooms: [room],
  walls: [wall],
}

const xy = (points: ReadonlyArray<{ x: number; y: number }>) =>
  points.map(({ x, y }) => [x, y])

function withOpening(
  base: PlanDocument,
  type: 'door' | 'window',
  host: OpeningHost,
  offset: number,
): PlanDocument {
  const line = openingHostLine(base, host)
  if (!line) throw new Error('no host line')
  return {
    ...base,
    openings: [...base.openings, createOpening(type, host, offset, line)],
  }
}

/** Where the middle of an opening is on the plan, on the line it is measured along. */
function middleOf(p: PlanDocument, opening: Opening) {
  const line = openingHostLine(p, opening.host)
  if (!line) throw new Error('no host line')
  const at = pointOnHost(line, opening.offset + opening.width / 2, 0)
  return [Math.round(at.x), Math.round(at.y)]
}

describe('splitRoomByWall', () => {
  it('replaces a room and the wall across it with two rooms that share that wall', () => {
    const split = splitRoomByWall(plan, wall.id, 'Room 2')
    if (!split) throw new Error('room was not split')
    expect(split.plan.walls).toEqual([])
    expect(split.plan.rooms).toHaveLength(2)
    const kept = split.plan.rooms.find((r) => r.id === split.keptRoomId)
    const added = split.plan.rooms.find((r) => r.id === split.newRoomId)
    // The larger part keeps the room; each part ends half the partition short of its centre line.
    expect(kept?.id).toBe(room.id)
    expect(kept?.name).toBe('Living')
    expect(added?.name).toBe('Room 2')
    expect(polygonArea(kept?.points ?? [])).toBe(3950 * 4000)
    expect(polygonArea(added?.points ?? [])).toBe(1950 * 4000)
    // The shared wall is as thick as the partition was.
    const cut = [...(kept?.points ?? []), ...(added?.points ?? [])].filter(
      (point) => point.wallThickness === 100,
    )
    expect(cut).toHaveLength(2)
    expect(() => parsePlan(split.plan)).not.toThrow()
  })

  it('keeps doors and windows where they are, also the door in the partition', () => {
    const top: OpeningHost = {
      kind: 'roomEdge',
      roomId: room.id,
      pointId: room.points[0].id,
    }
    let base = withOpening(plan, 'window', top, 400)
    base = withOpening(base, 'window', top, 3000)
    base = withOpening(base, 'door', { kind: 'wall', wallId: wall.id }, 1500)
    const before = base.openings.map((opening) => middleOf(base, opening))
    const split = splitRoomByWall(base, wall.id, 'Room 2')
    if (!split) throw new Error('room was not split')
    expect(split.plan.openings).toHaveLength(3)
    const after = split.plan.openings.map((o) => middleOf(split.plan, o))
    // The door moved from the centre line of the partition to the face of one of the rooms.
    expect(after.slice(0, 2)).toEqual(before.slice(0, 2))
    expect(Math.abs(after[2][0] - before[2][0])).toBe(50)
    expect(after[2][1]).toBe(before[2][1])
    // The two windows are in different rooms now.
    const hosts = split.plan.openings.map(
      (o) => o.host.kind === 'roomEdge' && o.host.roomId,
    )
    expect(hosts[0]).not.toBe(hosts[1])
    expect(() => parsePlan(split.plan)).not.toThrow()
  })

  it('does not split when a window is where the partition meets the wall', () => {
    const top: OpeningHost = {
      kind: 'roomEdge',
      roomId: room.id,
      pointId: room.points[0].id,
    }
    expect(
      splitRoomByWall(withOpening(plan, 'window', top, 1500), wall.id, 'x'),
    ).toBeNull()
  })

  it('does not split for a wall that stops short, or lies outside the room', () => {
    const short = createWall({ a: { x: 2000, y: 0 }, b: { x: 2000, y: 3000 } })
    expect(
      splitRoomByWall({ ...plan, walls: [short] }, short.id, 'x'),
    ).toBeNull()
    const along = createWall({ a: { x: 1000, y: 0 }, b: { x: 3000, y: 0 } })
    expect(
      splitRoomByWall({ ...plan, walls: [along] }, along.id, 'x'),
    ).toBeNull()
    expect(splitRoomByWall(plan, 'missing', 'x')).toBeNull()
  })

  it('splits from a corner, and at an angle', () => {
    // An L-shaped room cut from its inner corner to the opposite wall.
    const lShaped = createPolygonRoom({
      points: [
        { x: 0, y: 0 },
        { x: 6000, y: 0 },
        { x: 6000, y: 2000 },
        { x: 2000, y: 2000 },
        { x: 2000, y: 5000 },
        { x: 0, y: 5000 },
      ],
    })
    const fromCorner = createWall({
      a: { x: 2000, y: 2000 },
      b: { x: 0, y: 2000 },
    })
    const split = splitRoomByWall(
      { ...createEmptyPlan(), rooms: [lShaped], walls: [fromCorner] },
      fromCorner.id,
      'Room 2',
    )
    expect(split?.plan.rooms).toHaveLength(2)
    const areas = split?.plan.rooms
      .map((r) => polygonArea(r.points))
      .sort((p, q) => p - q)
    // 2 x 3 m below the cut and 6 x 2 m above it, each less half the partition.
    expect(areas).toEqual([2000 * 2950, 6000 * 2000 - 2000 * 50])

    const slanted = createWall({
      a: { x: 1000, y: 0 },
      b: { x: 3000, y: 4000 },
    })
    const second = splitRoomByWall(
      { ...plan, walls: [slanted] },
      slanted.id,
      'Room 2',
    )
    expect(second?.plan.rooms).toHaveLength(2)
    expect(() => second && parsePlan(second.plan)).not.toThrow()
  })
})

describe('mergeRooms', () => {
  const split = splitRoomByWall(plan, wall.id, 'Room 2')
  if (!split) throw new Error('room was not split')

  it('offers the room on the other side of a shared wall', () => {
    const [candidate] = mergeableNeighbours(split.plan, split.keptRoomId)
    expect(candidate.roomId).toBe(split.newRoomId)
    expect(mergeableNeighbours(plan, room.id)).toEqual([])
  })

  it('undoes a split: one room with the corners it had', () => {
    const [candidate] = mergeableNeighbours(split.plan, split.keptRoomId)
    const merged = mergeRooms(split.plan, split.keptRoomId, candidate.pointId)
    if (!merged) throw new Error('rooms were not merged')
    expect(merged.plan.rooms).toHaveLength(1)
    const [whole] = merged.plan.rooms
    expect(whole.id).toBe(room.id)
    expect(whole.name).toBe('Living')
    expect(polygonArea(whole.points)).toBe(6000 * 4000)
    expect(whole.points).toHaveLength(4)
    expect(
      whole.points.every((point) => point.wallThickness === undefined),
    ).toBe(true)
    expect(() => parsePlan(merged.plan)).not.toThrow()
  })

  it('keeps the openings of both rooms and drops those in the wall that goes', () => {
    const top: OpeningHost = {
      kind: 'roomEdge',
      roomId: room.id,
      pointId: room.points[0].id,
    }
    let base = withOpening(plan, 'window', top, 400)
    base = withOpening(base, 'window', top, 3000)
    base = withOpening(base, 'door', { kind: 'wall', wallId: wall.id }, 1500)
    const before = base.openings.slice(0, 2).map((o) => middleOf(base, o))
    const parts = splitRoomByWall(base, wall.id, 'Room 2')
    if (!parts) throw new Error('room was not split')
    const [candidate] = mergeableNeighbours(parts.plan, parts.keptRoomId)
    const merged = mergeRooms(parts.plan, parts.keptRoomId, candidate.pointId)
    if (!merged) throw new Error('rooms were not merged')
    expect(merged.plan.openings.map((o) => o.type)).toEqual([
      'window',
      'window',
    ])
    expect(merged.plan.openings.map((o) => middleOf(merged.plan, o))).toEqual(
      before,
    )
    expect(() => parsePlan(merged.plan)).not.toThrow()
  })

  it('joins rooms of different widths with a step', () => {
    const a = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
    const b = createRectRoom({ x: 4150, y: 500, width: 3000, depth: 2000 })
    const base = { ...createEmptyPlan(), rooms: [a, b] }
    const merged = mergeRooms(base, a.id, a.points[1].id)
    if (!merged) throw new Error('rooms were not merged')
    const [whole] = merged.plan.rooms
    expect(polygonArea(whole.points)).toBe(4000 * 3000 + 3150 * 2000)
    expect(xy(whole.points)).toContainEqual([4000, 500])
    expect(xy(whole.points)).toContainEqual([7150, 2500])
  })
})
