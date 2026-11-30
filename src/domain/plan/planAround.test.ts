import { describe, expect, it } from 'vitest'
import { largeApartment } from './apartment.fixture'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createStructure,
  createWall,
} from './factory'
import { createOpening, openingHostLine } from './openings'
import { SIZE_SPREAD, expectSameAround } from './planAround.fixture'
import { planAround } from './planAround'
import type { Item, Opening, PlanDocument, Room } from './schema'

const piece = (x: number, y: number, input: Partial<Item> = {}): Item => ({
  ...createItem({
    kind: 'chair',
    name: 'Chair',
    x,
    y,
    width: 500,
    depth: 500,
    height: 900,
    color: '#fff',
  }),
  ...input,
})
const windowIn = (plan: PlanDocument, room: Room, side: number): Opening => {
  const host = {
    kind: 'roomEdge' as const,
    roomId: room.id,
    pointId: room.points[side].id,
  }
  const line = openingHostLine(plan, host)
  if (!line) throw new Error('no host line')
  return createOpening('window', host, 1000, line)
}

// Room A (4 x 3 m) with a sofa 2000 x 900 against its top wall; room B beside it; room C 20 m down.
const roomA = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const roomB = createRectRoom({ x: 4150, y: 0, width: 4000, depth: 3000 })
const roomC = createRectRoom({ x: 0, y: 20_000, width: 4000, depth: 3000 })
const sofa = piece(2000, 450, { kind: 'sofa', width: 2000, depth: 900 })
const ids = (things: ReadonlyArray<{ id: string }>) =>
  things.map((thing) => thing.id)

describe('planAround', () => {
  const lamp = piece(2000, 450, {
    kind: 'table_lamp',
    elevation: 800,
    standsOn: sofa.id,
  })
  const near = piece(2000, 1800)
  const inLine = piece(7000, 300)
  const far = piece(7000, 2500)
  const column = createStructure({ x: 7500, y: 2600, width: 300, depth: 300 })
  const base: PlanDocument = {
    ...createEmptyPlan(),
    rooms: [roomA, roomB, roomC],
  }
  const farWindow = windowIn(base, roomC, 2)
  const plan: PlanDocument = {
    ...base,
    structures: [column],
    openings: [farWindow],
    items: [sofa, lamp, near, inLine, far],
  }
  const around = planAround(plan, sofa.id, 2020)

  it('keeps what is within reach, and what is in line with a side however far', () => {
    expect(ids(around.items)).toEqual([sofa.id, lamp.id, near.id, inLine.id])
    expect(ids(around.rooms)).toEqual([roomA.id, roomB.id])
  })

  it('drops what is out of reach and out of line: an item, a column, a window and its room', () => {
    expect(around.structures).toEqual([])
    expect(around.openings).toEqual([])
    expect(planAround(plan, sofa.id, 6000).structures).toEqual([column])
  })

  it('keeps what the stand-in stands on and the room it is in, however far their walls', () => {
    const hall = createRectRoom({
      x: -15_000,
      y: -15_000,
      width: 30_000,
      depth: 30_000,
    })
    const shelf = piece(-12_000, -12_000, { kind: 'shelf' })
    const vase = piece(0, 0, { kind: 'vase', standsOn: shelf.id })
    const odd: PlanDocument = {
      ...createEmptyPlan(),
      rooms: [hall],
      items: [shelf, vase],
    }
    const result = planAround(odd, vase.id, 500)
    expect(ids(result.rooms)).toEqual([hall.id])
    expect(ids(result.items)).toEqual([shelf.id, vase.id])
  })

  it('keeps the wall a kept window is in, even when the wall itself is out of reach', () => {
    // A free wall along y = 0 from x 3550; a window in it from x 3600, its zone 300 deep on each side.
    const wall = createWall({ a: { x: 3550, y: 0 }, b: { x: 6000, y: 0 } })
    const host = { kind: 'wall' as const, wallId: wall.id }
    const line = openingHostLine({ ...createEmptyPlan(), walls: [wall] }, host)
    if (!line) throw new Error('no host line')
    const window = createOpening('window', host, 50, line)
    const desk = piece(3000, 700, { kind: 'desk', width: 1000, depth: 400 })
    const result = planAround(
      {
        ...createEmptyPlan(),
        walls: [wall],
        openings: [window],
        items: [desk],
      },
      desk.id,
      200,
    )
    expect(ids(result.openings)).toEqual([window.id])
    expect(ids(result.walls)).toEqual([wall.id])
  })

  it('the whole plan for an unknown item', () => {
    expect(planAround(plan, 'nothing', 100)).toBe(plan)
  })
})

describe('planAround on a flat of 50 items and 20 openings', () => {
  const flat = largeApartment(1)

  it('keeps the room or wall of every door and window it keeps, and leaves things out', () => {
    let kept = 0
    let all = 0
    for (const item of flat.items) {
      const around = planAround(flat, item.id, 2000)
      const rooms = new Set(ids(around.rooms))
      const walls = new Set(ids(around.walls))
      for (const { host } of around.openings)
        expect(
          host.kind === 'roomEdge'
            ? rooms.has(host.roomId)
            : walls.has(host.wallId),
        ).toBe(true)
      kept += around.items.length + around.openings.length
      all += flat.items.length + flat.openings.length
    }
    expect(kept / all).toBeLessThan(0.75)
  })

  // The neighbourhood is right only if every answer is the same: when one differs, the
  // neighbourhood is wrong, not this test. Each item takes two sizes of the spread in turn
  // (every answer is worked out twice on a large plan: a full spread for each would take long).
  const sizesFor = (index: number) =>
    [index, index + 4].map((at) => SIZE_SPREAD[at % SIZE_SPREAD.length])

  it('gives the same answers as the whole plan for every item and a spread of sizes', () => {
    flat.items.forEach((item, index) =>
      expectSameAround(flat, item.id, sizesFor(index)),
    )
  }, 60_000)

  it('and on a second flat', () => {
    const other = largeApartment(7)
    other.items.forEach((item, index) =>
      expectSameAround(other, item.id, sizesFor(index + 2).slice(0, 1)),
    )
  }, 60_000)
})
