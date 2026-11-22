import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  createPolygonRoom,
  createRectRoom,
  createWall,
} from './factory'
import { createOpening, openingHostLine } from './openings'
import { repairPlan } from './repair'
import type { OpeningHost, PlanDocument } from './schema'

const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const topEdge: OpeningHost = {
  kind: 'roomEdge',
  roomId: room.id,
  pointId: room.points[0].id,
}
const base: PlanDocument = { ...createEmptyPlan(), rooms: [room] }

function doorAt(plan: PlanDocument, host: OpeningHost, offset: number) {
  const line = openingHostLine(plan, host)
  if (!line) throw new Error('no host line')
  return createOpening('door', host, offset, line)
}

describe('repairPlan', () => {
  it('returns a sound plan as it is', () => {
    const plan = { ...base, openings: [doorAt(base, topEdge, 500)] }
    expect(repairPlan(plan)).toEqual({ plan, removed: 0 })
    expect(repairPlan(plan).plan).toBe(plan)
  })

  it('drops rooms whose walls cross or that have no area', () => {
    const bowTie = createPolygonRoom({
      points: [
        { x: 0, y: 0 },
        { x: 1000, y: 1000 },
        { x: 1000, y: 0 },
        { x: 0, y: 1000 },
      ],
    })
    const flat = createPolygonRoom({
      points: [
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
        { x: 2000, y: 0 },
      ],
    })
    const repaired = repairPlan({ ...base, rooms: [room, bowTie, flat] })
    expect(repaired.plan.rooms).toEqual([room])
    expect(repaired.removed).toBe(2)
  })

  it('drops free walls without length, and the openings in them', () => {
    const dot = { ...createWall({ a: { x: 5, y: 5 }, b: { x: 900, y: 5 } }) }
    const door = doorAt(
      { ...base, walls: [dot] },
      { kind: 'wall', wallId: dot.id },
      0,
    )
    const collapsed = { ...dot, b: dot.a }
    const repaired = repairPlan({
      ...base,
      walls: [collapsed],
      openings: [door],
    })
    expect(repaired.plan.walls).toEqual([])
    expect(repaired.plan.openings).toEqual([])
    expect(repaired.removed).toBe(2)
  })

  it('drops openings that cannot be in their wall, and pulls back the ones that stick out', () => {
    const tooWide = { ...doorAt(base, topEdge, 0), width: 5000 }
    const stickingOut = { ...doorAt(base, topEdge, 0), offset: 3900 }
    const repaired = repairPlan({ ...base, openings: [tooWide, stickingOut] })
    expect(repaired.plan.openings).toEqual([{ ...stickingOut, offset: 3200 }])
    expect(repaired.removed).toBe(1)
  })

  it('drops an opening that overlaps one kept before it', () => {
    const first = doorAt(base, topEdge, 500)
    const second = doorAt(base, topEdge, 900)
    const repaired = repairPlan({ ...base, openings: [first, second] })
    expect(repaired.plan.openings).toEqual([first])
  })

  it('leaves alone openings of two rooms that meet in a shared wall', () => {
    // The editor lets two rooms be pushed together; what their openings then do in the
    // wall they share is for the user to see and sort out, not for a repair to delete.
    const right = createRectRoom({ x: 4150, y: 0, width: 3000, depth: 3000 })
    const plan = { ...base, rooms: [room, right] }
    const door = doorAt(
      plan,
      { kind: 'roomEdge', roomId: room.id, pointId: room.points[1].id },
      1000,
    )
    const window = doorAt(
      plan,
      { kind: 'roomEdge', roomId: right.id, pointId: right.points[3].id },
      1200,
    )
    const both = { ...plan, openings: [door, window] }
    expect(repairPlan(both)).toEqual({ plan: both, removed: 0 })
  })

  it('drops openings on edges that are not walls', () => {
    const door = doorAt(base, topEdge, 500)
    const open = {
      ...room,
      points: room.points.map((point, index) =>
        index === 0 ? { ...point, boundary: 'none' as const } : point,
      ),
    }
    expect(
      repairPlan({ ...base, rooms: [open], openings: [door] }).plan.openings,
    ).toEqual([])
  })

  it('fits the cut of an L-shaped item into the item', () => {
    const sofa = {
      ...createItem({
        kind: 'sofa',
        name: 'Sofa',
        x: 0,
        y: 0,
        width: 2400,
        depth: 1600,
        height: 800,
        color: '#fbc1b8',
      }),
      // What a careless edit could leave behind: a cut as large as the item.
      shape: {
        kind: 'l' as const,
        cutWidth: 2400,
        cutDepth: 1600,
        cutSide: 'left' as const,
      },
    }
    const [repaired] = repairPlan({ ...base, items: [sofa] }).plan.items
    expect(repaired.shape).toEqual({ kind: 'rect' })
  })

  it("brings an item that follows its product to the product's size, and ends a link to nothing", () => {
    const product = { id: 'p1', name: 'PAX', width: 1500, depth: 600 }
    const make = (id: string, productId?: string) => ({
      ...createItem({
        kind: 'wardrobe',
        name: 'Wardrobe',
        x: 1000,
        y: 1000,
        width: 1000,
        depth: 580,
        height: 2000,
        color: '#ffffff',
      }),
      id,
      sizeFromProduct: true,
      ...(productId ? { productId } : {}),
    })
    const { plan } = repairPlan({
      ...createEmptyPlan(),
      products: [product],
      items: [make('a', 'p1'), make('b')],
    })
    expect(plan.items[0]).toMatchObject({
      width: 1500,
      depth: 600,
      height: 2000,
    })
    expect(plan.items[1]).not.toHaveProperty('sizeFromProduct')
    expect(plan.items[1].width).toBe(1000)
  })
})
