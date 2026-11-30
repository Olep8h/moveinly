import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from './factory'
import { ghostOf as ghostAt } from './ghost'
import { createOpening, openingHostLine } from './openings'
import { placementFor as placementAt } from './placement'
import { expectSameAroundAll } from './planAround.fixture'
import type { Judged } from './planAround.fixture'
import type { ProductBox } from './productPlace'
import type { Item, Opening, PlanDocument } from './schema'

/** Every place judged below, to judge again on its neighbourhood at the end. */
const judged: Judged[] = []
const record = (plan: PlanDocument, itemId: string, size: ProductBox) =>
  judged.push({ plan, itemId, size: { height: null, ...size } })
const placementFor: typeof placementAt = (plan, itemId, size) => {
  record(plan, itemId, size)
  return placementAt(plan, itemId, size)
}
const ghostOf: typeof ghostAt = (plan, itemId, size) => {
  record(plan, itemId, size)
  return ghostAt(plan, itemId, size)
}

// A 4 x 3 m room, ceiling 2600; a sofa 2000 x 900 x 800 against the top wall in the middle.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const sofa = createItem({
  kind: 'sofa',
  name: 'Sofa',
  x: 2000,
  y: 450,
  width: 2000,
  depth: 900,
  height: 800,
  color: '#fbc1b8',
})
const planOf = (items: Item[], openings: Opening[] = []): PlanDocument => ({
  ...createEmptyPlan(),
  rooms: [room],
  openings,
  items,
})
/** A door in the top wall, `offset` from its left end, swinging into the room. */
const topDoor = (offset: number): Opening => {
  const host = {
    kind: 'roomEdge' as const,
    roomId: room.id,
    pointId: room.points[0].id,
  }
  const line = openingHostLine(planOf([]), host)
  if (!line) throw new Error('no host line')
  return createOpening('door', host, offset, line)
}

describe('placementFor', () => {
  it('stays where the stand-in is when the product stands there', () => {
    expect(
      placementFor(planOf([sofa]), sofa.id, {
        width: 1800,
        depth: 900,
        height: 800,
      }),
    ).toEqual({ centre: { x: 2000, y: 450 }, moved: 0, awayFrom: null })
  })

  it('a wider product moves by exactly its overlap away from a door, never turned', () => {
    const plan = planOf([sofa], [topDoor(3150)])
    expect(
      placementFor(plan, sofa.id, { width: 2400, depth: 900, height: 800 }),
    ).toEqual({ centre: { x: 1950, y: 450 }, moved: 50, awayFrom: 'door' })
  })

  it('a stand-in already over a door: a narrower product clear of it does not move', () => {
    const plan = planOf([sofa], [topDoor(2700)])
    expect(
      placementFor(plan, sofa.id, { width: 1300, depth: 900, height: 800 }),
    ).toEqual({ centre: { x: 2000, y: 450 }, moved: 0, awayFrom: null })
  })

  it('a deeper product keeps its back to the wall: no move', () => {
    expect(
      placementFor(planOf([sofa]), sofa.id, {
        width: 2000,
        depth: 1000,
        height: 800,
      }),
    ).toEqual({ centre: { x: 2000, y: 500 }, moved: 0, awayFrom: null })
  })

  it('null when the product fits nowhere, or the stand-in is unknown', () => {
    expect(
      placementFor(planOf([sofa]), sofa.id, {
        width: 4100,
        depth: 900,
        height: 800,
      }),
    ).toBeNull()
    expect(
      placementFor(planOf([sofa]), 'nothing', {
        width: 1,
        depth: 1,
        height: 1,
      }),
    ).toBeNull()
  })
})

describe('ghostOf', () => {
  // A coffee table in front of the sofa: its back edge at y 1000.
  const table = createItem({
    kind: 'coffee_table',
    name: 'Table',
    x: 2000,
    y: 1400,
    width: 1200,
    depth: 800,
    height: 450,
    color: '#fff',
  })

  it('a product that fits clashes with nothing', () => {
    const ghost = ghostOf(planOf([sofa, table]), sofa.id, {
      width: 2000,
      depth: 900,
    })
    expect(ghost?.clashes).toEqual({
      walls: false,
      itemIds: [],
      doorIds: [],
      windowIds: [],
    })
    expect(ghost?.footprint).toMatchObject({
      x: 2000,
      y: 450,
      width: 2000,
      depth: 900,
      rotation: 0,
      shape: { kind: 'rect' },
    })
  })

  it('a too-deep product keeps its back to the wall and marks the table', () => {
    const ghost = ghostOf(planOf([sofa, table]), sofa.id, {
      width: 2000,
      depth: 1200,
    })
    expect(ghost?.footprint).toMatchObject({ x: 2000, y: 600, depth: 1200 })
    expect(ghost?.clashes).toEqual({
      walls: false,
      itemIds: [table.id],
      doorIds: [],
      windowIds: [],
    })
  })

  it('marks the door it would block and the wall it would run into', () => {
    const door = topDoor(3150)
    const wide = ghostOf(planOf([sofa], [door]), sofa.id, {
      width: 4200,
      depth: 900,
    })
    expect(wide?.clashes.walls).toBe(true)
    expect(wide?.clashes.doorIds).toEqual([door.id])
  })

  it('null for an unknown stand-in', () => {
    expect(
      ghostOf(planOf([sofa]), 'nothing', { width: 1, depth: 1 }),
    ).toBeNull()
  })
})

describe('the ghost and the placement agree (final review)', () => {
  // A table in the middle of the room: nothing behind it.
  const table = createItem({
    kind: 'table',
    name: 'Table',
    x: 2000,
    y: 1500,
    width: 1000,
    depth: 800,
    height: 750,
    color: '#fff',
  })
  // An armchair 50 mm in the way of a 1100 wide product, to the right.
  const armchair = createItem({
    kind: 'armchair',
    name: 'Armchair',
    x: 2800,
    y: 1500,
    width: 600,
    depth: 800,
    height: 800,
    color: '#fff',
  })

  it('in the middle of a room the ghost is where the item lands', () => {
    const plan = planOf([table])
    const size = { width: 1000, depth: 1000, height: 750 }
    const placed = placementFor(plan, table.id, size)
    expect(placed).toEqual({
      centre: { x: 2000, y: 1600 },
      moved: 0,
      awayFrom: null,
    })
    expect(ghostOf(plan, table.id, size)?.footprint).toMatchObject({
      x: 2000,
      y: 1600,
    })
  })

  it('a move is only the slide that is needed, not a recentring in depth', () => {
    const plan = planOf([table, armchair])
    const size = { width: 1100, depth: 1000, height: 750 }
    expect(placementFor(plan, table.id, size)).toEqual({
      centre: { x: 1950, y: 1600 },
      moved: 50,
      awayFrom: 'item',
    })
    expect(ghostOf(plan, table.id, size)?.footprint).toMatchObject({
      x: 1950,
      y: 1600,
    })
  })

  it("what stands on the stand-in is not in the product's way", () => {
    const lamp = {
      ...createItem({
        kind: 'table_lamp',
        name: 'Lamp',
        x: 2000,
        y: 1500,
        width: 300,
        depth: 300,
        height: 500,
        color: '#fff',
        elevation: 750,
      }),
      standsOn: table.id,
    }
    const plan = planOf([table, lamp])
    const size = { width: 1000, depth: 800, height: 900 }
    expect(ghostOf(plan, table.id, size)?.clashes.itemIds).toEqual([])
    expect(placementFor(plan, table.id, size)).toMatchObject({ moved: 0 })
  })
})

describe("on the place's neighbourhood (planAround)", () => {
  it('every place above gives the same answers', () => {
    expect(judged.length).toBeGreaterThanOrEqual(10)
    expectSameAroundAll(judged)
  })
})
