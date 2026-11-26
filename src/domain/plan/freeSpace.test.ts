import { describe, expect, it } from 'vitest'
import { freeSpaceAround } from './freeSpace'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createWall,
} from './factory'
import { createOpening, openingHostLine } from './openings'
import type { Item, Opening, PlanDocument, Room, Wall } from './schema'

// A 4 x 3 m room with its inner corner at the origin; walls 150 thick, ceiling 2600.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
/** A sofa 2000 x 900 x 800, unless told otherwise. */
const item = (input: Partial<Item>): Item => ({
  ...createItem({
    kind: 'sofa',
    name: 'Sofa',
    x: 2000,
    y: 450,
    width: 2000,
    depth: 900,
    height: 800,
    color: '#fbc1b8',
  }),
  ...input,
})
const planOf = (
  items: Item[],
  extra: { rooms?: Room[]; openings?: Opening[]; walls?: Wall[] } = {},
): PlanDocument => ({
  ...createEmptyPlan(),
  rooms: [room],
  ...extra,
  items,
})
/** A door or window in the wall of `room` that starts at point `edge`, `offset` along it. */
const opening = (
  type: 'door' | 'window',
  edge: number,
  offset: number,
): Opening => {
  const host = {
    kind: 'roomEdge' as const,
    roomId: room.id,
    pointId: room.points[edge].id,
  }
  const line = openingHostLine(planOf([]), host)
  if (!line) throw new Error('no host line')
  return createOpening(type, host, offset, line)
}

describe('freeSpaceAround', () => {
  it('a sofa against the top wall in the middle', () => {
    const sofa = item({})
    expect(freeSpaceAround(planOf([sofa]), sofa.id)).toEqual({
      reach: { left: 1000, right: 1000, back: 0, front: 2100 },
      maxWidth: 4000,
      maxDepth: 3000,
      height: 800,
      conflicts: [],
    })
  })

  it('measures a turned item in its own frame', () => {
    const sofa = item({ x: 450, y: 1500, rotation: 270 })
    expect(freeSpaceAround(planOf([sofa]), sofa.id)?.reach).toEqual({
      left: 500,
      right: 500,
      back: 0,
      front: 3100,
    })
  })

  it('turned by 30° beside a free wall at 30°: the back reach is the gap', () => {
    const angle = (30 * Math.PI) / 180
    const back = { x: Math.sin(angle), y: -Math.cos(angle) }
    const along = { x: Math.cos(angle), y: Math.sin(angle) }
    // The wall's face is 100 behind the sofa's back: its centre line 450 + 100 + 50 from the middle.
    const middle = { x: 2000, y: 2000 }
    const centre = {
      x: middle.x + 600 * back.x,
      y: middle.y + 600 * back.y,
    }
    const wall = createWall({
      a: { x: centre.x - 3000 * along.x, y: centre.y - 3000 * along.y },
      b: { x: centre.x + 3000 * along.x, y: centre.y + 3000 * along.y },
      thickness: 100,
    })
    const sofa = item({ ...middle, rotation: 30 })
    const space = freeSpaceAround(
      planOf([sofa], { rooms: [], walls: [wall] }),
      sofa.id,
    )
    expect(space?.reach.back).toBeGreaterThanOrEqual(99)
    expect(space?.reach.back).toBeLessThanOrEqual(100)
    expect(space?.reach.front).toBeNull()
  })

  it('an armchair stops the right side, a rug does not', () => {
    const sofa = item({})
    const armchair = item({ x: 3600, width: 400 })
    const rug = item({ x: 3600, width: 400, height: 10 })
    expect(
      freeSpaceAround(planOf([sofa, armchair]), sofa.id)?.reach.right,
    ).toBe(400)
    expect(freeSpaceAround(planOf([sofa, rug]), sofa.id)?.reach.right).toBe(
      1000,
    )
  })

  it('a shelf hung at 1500 stops only a tall height', () => {
    const sofa = item({})
    const shelf = item({
      x: 3600,
      y: 150,
      width: 400,
      depth: 300,
      height: 300,
      elevation: 1500,
    })
    const plan = planOf([sofa, shelf])
    expect(freeSpaceAround(plan, sofa.id)?.reach.right).toBe(1000)
    const tall = freeSpaceAround(plan, sofa.id, { height: 2000 })
    expect(tall?.reach.right).toBe(400)
    expect(tall?.height).toBe(2000)
  })

  it('a door swing stops the reach at its arc; a shelf above the door does not', () => {
    // In the right wall, 100 from its top end: the leaf sweeps x 3200..4000, y 100..900.
    const door = opening('door', 1, 100)
    const sofa = item({})
    expect(
      freeSpaceAround(planOf([sofa], { openings: [door] }), sofa.id)?.reach
        .right,
    ).toBe(200)
    const shelf = item({ y: 150, depth: 300, height: 300, elevation: 2100 })
    expect(
      freeSpaceAround(planOf([shelf], { openings: [door] }), shelf.id)?.reach
        .right,
    ).toBe(1000)
  })

  it('a window limits only a tall height, and only past half its glass', () => {
    // In the top wall from x 1000 to 2200, sill 900, top 2300.
    const window = opening('window', 0, 1000)
    const sofa = item({ x: 3200, width: 1000 })
    const plan = planOf([sofa], { openings: [window] })
    expect(freeSpaceAround(plan, sofa.id)?.reach.left).toBe(2700)
    expect(freeSpaceAround(plan, sofa.id, { height: 2000 })?.reach.left).toBe(
      1100,
    )
  })

  it('a lamp on the table does not limit the table, and the table does not limit the lamp', () => {
    const table = item({
      id: 'table',
      kind: 'table',
      x: 2000,
      y: 1500,
      width: 1200,
      depth: 800,
      height: 750,
    })
    const lamp = item({
      kind: 'table_lamp',
      x: 2000,
      y: 1500,
      width: 300,
      depth: 300,
      height: 500,
      elevation: 750,
      standsOn: 'table',
    })
    const plan = planOf([table, lamp])
    expect(freeSpaceAround(plan, table.id)).toEqual(
      freeSpaceAround(planOf([table]), table.id),
    )
    expect(freeSpaceAround(plan, lamp.id)?.reach).toEqual({
      left: 1850,
      right: 1850,
      back: 1350,
      front: 1350,
    })
  })

  it('names a conflict and measures around it', () => {
    // In the top wall from x 2700: the leaf sweeps x 2700..3500, y 0..800, into the sofa.
    const door = opening('door', 0, 2700)
    const sofa = item({})
    expect(
      freeSpaceAround(planOf([sofa], { openings: [door] }), sofa.id),
    ).toMatchObject({ conflicts: ['door'], reach: { right: 1000 } })
  })

  it('a sofa 5 mm into the wall behind it: back 0, the rest as usual', () => {
    const sofa = item({ y: 445 })
    expect(freeSpaceAround(planOf([sofa]), sofa.id)).toMatchObject({
      reach: { left: 1000, right: 1000, back: 0, front: 2105 },
      conflicts: ['building'],
    })
  })

  it('a table on a balcony stops at the railing', () => {
    const rect = createRectRoom({ x: 0, y: 0, width: 3000, depth: 1200 })
    const balcony: Room = {
      ...rect,
      kind: 'balcony',
      points: rect.points.map((point) => ({ ...point, boundary: 'railing' })),
    }
    const table = item({ x: 1500, y: 600, width: 1200, depth: 600 })
    expect(
      freeSpaceAround(planOf([table], { rooms: [balcony] }), table.id)?.reach,
    ).toEqual({ left: 900, right: 900, back: 300, front: 300 })
  })

  it('nothing within 10 m: null reach and null maxima', () => {
    const sofa = item({})
    expect(freeSpaceAround(planOf([sofa], { rooms: [] }), sofa.id)).toEqual({
      reach: { left: null, right: null, back: null, front: null },
      maxWidth: null,
      maxDepth: null,
      height: 800,
      conflicts: [],
    })
  })

  it('a U sofa stops where its arm meets a side table, though the arm passes it later', () => {
    const sofa = item({
      x: 2000,
      y: 1500,
      width: 2400,
      depth: 1600,
      shape: { kind: 'u', armWidth: 700, seatDepth: 900 },
    })
    const side = item({ x: 3400, y: 1950, width: 300, depth: 300, height: 500 })
    expect(freeSpaceAround(planOf([sofa, side]), sofa.id)?.reach.right).toBe(50)
  })

  it('a round table stops at a thin stand near its edge', () => {
    const table = item({
      x: 2000,
      y: 1500,
      width: 1000,
      depth: 1000,
      shape: { kind: 'ellipse' },
    })
    const stand = item({ x: 2300, y: 1020, width: 40, depth: 40 })
    const reach = freeSpaceAround(planOf([table, stand]), table.id)?.reach
    expect(reach?.right).toBeLessThan(150)
  })

  it('null for an unknown id', () => {
    expect(freeSpaceAround(planOf([]), 'nope')).toBeNull()
  })
})
