import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom, createWall } from './factory'
import { divideCheck, divideRoomAlongWall, wallAcrossRoom } from './wallAcross'
import type { PlanDocument } from './schema'

// A 4 x 3 m room with its inner corner at the origin; its walls are 150 mm thick.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const withWall = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  const wall = createWall({ a, b })
  const plan: PlanDocument = {
    ...createEmptyPlan(),
    rooms: [room],
    walls: [wall],
  }
  return { plan, wallId: wall.id }
}

describe('wallAcrossRoom', () => {
  it('carries a wall along its own line to both sides of the room it is in', () => {
    const { plan, wallId } = withWall({ x: 2000, y: 400 }, { x: 2000, y: 2500 })
    expect(wallAcrossRoom(plan, wallId)).toEqual({
      roomId: room.id,
      a: { x: 2000, y: 0 },
      b: { x: 2000, y: 3000 },
      gapA: 400,
      gapB: 500,
      isPastA: false,
      isPastB: false,
    })
  })

  it('pulls back an end that was drawn into the wall of the room, or beyond it', () => {
    // Started on the outer edge of the top wall, let go a little past the bottom one.
    const { plan, wallId } = withWall(
      { x: 2000, y: -150 },
      { x: 2000, y: 3200 },
    )
    expect(wallAcrossRoom(plan, wallId)).toMatchObject({
      a: { x: 2000, y: 0 },
      b: { x: 2000, y: 3000 },
      gapA: 150,
      gapB: 200,
      isPastA: true,
      isPastB: true,
    })
  })

  it('follows a slanted wall', () => {
    const { plan, wallId } = withWall(
      { x: 1000, y: 1000 },
      { x: 2000, y: 2000 },
    )
    expect(wallAcrossRoom(plan, wallId)).toMatchObject({
      a: { x: 0, y: 0 },
      b: { x: 3000, y: 3000 },
    })
  })

  it('knows a wall that is in no room', () => {
    const { plan, wallId } = withWall({ x: 6000, y: 0 }, { x: 6000, y: 3000 })
    expect(wallAcrossRoom(plan, wallId)).toBeNull()
    expect(wallAcrossRoom(plan, 'no-wall')).toBeNull()
  })
})

describe('divideCheck', () => {
  it('says a wall from wall to wall is ready to divide the room', () => {
    const { plan, wallId } = withWall({ x: 2000, y: 0 }, { x: 2000, y: 3000 })
    expect(divideCheck(plan, wallId)).toEqual({ kind: 'ready' })
  })

  it('says how far a wall is from reaching, when extending it would divide the room', () => {
    const { plan, wallId } = withWall({ x: 2000, y: 100 }, { x: 2000, y: 2500 })
    expect(divideCheck(plan, wallId)).toEqual({
      kind: 'extend',
      short: 500,
      past: 0,
    })
    // One end in the room's wall, the other short of the far side.
    const mixed = withWall({ x: 2000, y: -150 }, { x: 2000, y: 2900 })
    expect(divideCheck(mixed.plan, mixed.wallId)).toEqual({
      kind: 'extend',
      short: 100,
      past: 150,
    })
  })

  it('says why a wall cannot divide anything', () => {
    const outside = withWall({ x: 6000, y: 0 }, { x: 6000, y: 3000 })
    expect(divideCheck(outside.plan, outside.wallId)).toEqual({
      kind: 'no',
      reason: 'not-in-room',
    })
    // Along the very edge of the room: the part beside it would be a sliver.
    const sliver = withWall({ x: 100, y: 500 }, { x: 100, y: 2500 })
    expect(divideCheck(sliver.plan, sliver.wallId)).toEqual({
      kind: 'no',
      reason: 'blocked',
    })
  })
})

describe('divideRoomAlongWall', () => {
  it("extends the wall to the room's walls and makes two rooms of one", () => {
    const { plan, wallId } = withWall({ x: 2000, y: 400 }, { x: 2000, y: 2500 })
    const split = divideRoomAlongWall(plan, wallId, 'Room 2')
    expect(split?.plan.rooms).toHaveLength(2)
    expect(split?.plan.walls).toEqual([])
    // The two parts reach from the top wall to the bottom one.
    for (const part of split?.plan.rooms ?? []) {
      const ys = part.points.map((point) => point.y)
      expect([Math.min(...ys), Math.max(...ys)]).toEqual([0, 3000])
    }
  })

  it('divides at once when the wall already reaches', () => {
    const { plan, wallId } = withWall({ x: 2000, y: 0 }, { x: 2000, y: 3000 })
    expect(
      divideRoomAlongWall(plan, wallId, 'Room 2')?.plan.rooms,
    ).toHaveLength(2)
  })

  it('does nothing where nothing can be divided', () => {
    const { plan, wallId } = withWall({ x: 6000, y: 0 }, { x: 6000, y: 3000 })
    expect(divideRoomAlongWall(plan, wallId, 'Room 2')).toBeNull()
  })

  it('keeps the part of a wall that runs on into the next room as a wall of its own', () => {
    const next = createRectRoom({ x: 4150, y: 0, width: 4000, depth: 3000 })
    const wall = createWall({ a: { x: 500, y: 1500 }, b: { x: 6000, y: 1500 } })
    const plan: PlanDocument = {
      ...createEmptyPlan(),
      rooms: [room, next],
      walls: [wall],
    }
    const split = divideRoomAlongWall(plan, wall.id, 'Room 3')
    // The first room is divided; the second still has its partition, from where the first ended.
    expect(split?.plan.rooms).toHaveLength(3)
    expect(split?.plan.walls).toHaveLength(1)
    expect(split?.plan.walls[0]).toMatchObject({
      a: { x: 4000, y: 1500 },
      b: { x: 6000, y: 1500 },
      thickness: wall.thickness,
    })
    expect(split?.plan.walls[0].id).not.toBe(wall.id)
  })
})
