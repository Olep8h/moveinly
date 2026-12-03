import { describe, expect, it } from 'vitest'
import { largeApartment } from './apartment.fixture'
import { createEmptyPlan, createItem, createRectRoom } from './factory'
import { itemsInRoom, roomOfItem } from './roomItems'
import type { Item, PlanDocument, Room } from './schema'

// Two rooms 4000 x 3000 sharing a wall 100 mm thick, and a balcony beside the second.
const roomA = createRectRoom({
  x: 0,
  y: 0,
  width: 4000,
  depth: 3000,
  name: 'A',
})
const roomB = createRectRoom({
  x: 4100,
  y: 0,
  width: 4000,
  depth: 3000,
  name: 'B',
})
const balcony: Room = {
  ...createRectRoom({ x: 8200, y: 0, width: 1500, depth: 3000, name: 'C' }),
  kind: 'balcony',
}

function item(name: string, x: number, y: number, width = 600): Item {
  return createItem({
    kind: 'table',
    name,
    x,
    y,
    width,
    depth: 600,
    height: 750,
    color: '#fbc1b8',
  })
}

function planOf(items: Item[], rooms: Room[] = [roomA, roomB, balcony]) {
  const plan: PlanDocument = {
    ...createEmptyPlan(),
    wallThickness: 100,
    rooms,
    items,
  }
  return plan
}

const ids = (items: ReadonlyArray<Item>) => items.map((entry) => entry.id)

describe('itemsInRoom', () => {
  it('puts an item whose centre is inside a room there only, even across a shared wall', () => {
    const table = item('Table', 3800, 1500, 1000)
    const plan = planOf([table])
    expect(ids(itemsInRoom(plan, roomA.id))).toEqual([table.id])
    expect(itemsInRoom(plan, roomB.id)).toEqual([])
    expect(roomOfItem(plan, table.id)).toBe(roomA.id)
  })

  it('gives an item centred in the shared wall band to the room drawn last', () => {
    const shelf = item('Shelf', 4050, 1500)
    expect(roomOfItem(planOf([shelf]), shelf.id)).toBe(roomB.id)
    expect(roomOfItem(planOf([shelf], [balcony, roomB, roomA]), shelf.id)).toBe(
      roomA.id,
    )
  })

  it('keeps an item on the balcony in the balcony, never in the room beside it', () => {
    const chair = item('Chair', 8900, 1500)
    const plan = planOf([chair])
    expect(ids(itemsInRoom(plan, balcony.id))).toEqual([chair.id])
    expect(itemsInRoom(plan, roomB.id)).toEqual([])
  })

  it('counts a rider in the room of the bottom of its stack, through a chain', () => {
    const table = item('Table', 3700, 1500, 1200)
    const lamp: Item = { ...item('Lamp', 4050, 1500, 200), standsOn: table.id }
    const vase: Item = { ...item('Vase', 4060, 1500, 100), standsOn: lamp.id }
    const plan = planOf([table, lamp, vase])
    expect(roomOfItem(plan, lamp.id)).toBe(roomA.id)
    expect(roomOfItem(plan, vase.id)).toBe(roomA.id)
    expect(ids(itemsInRoom(plan, roomA.id))).toEqual([
      table.id,
      lamp.id,
      vase.id,
    ])
    expect(itemsInRoom(plan, roomB.id)).toEqual([])
  })

  it('does not loop on a cycle of riders', () => {
    const a = item('A', 1000, 1000)
    const b: Item = { ...item('B', 1000, 1000), standsOn: a.id }
    const cyclic = planOf([{ ...a, standsOn: b.id }, b])
    expect(roomOfItem(cyclic, b.id)).toBe(roomA.id)
  })

  it('leaves an item outside every room out of every room', () => {
    const lost = item('Lost', 20_000, 20_000)
    const plan = planOf([lost])
    expect(roomOfItem(plan, lost.id)).toBeNull()
    for (const room of plan.rooms)
      expect(itemsInRoom(plan, room.id)).toEqual([])
  })

  it('gives nothing for an unknown room or item', () => {
    const plan = planOf([item('Table', 1000, 1000)])
    expect(itemsInRoom(plan, 'nope')).toEqual([])
    expect(roomOfItem(plan, 'nope')).toBeNull()
  })

  it('puts every item of a large flat in at most one room, in plan order', () => {
    const plan = largeApartment()
    const seen = new Map<string, number>()
    for (const room of plan.rooms) {
      const inside = itemsInRoom(plan, room.id)
      const order = inside.map((entry) => plan.items.indexOf(entry))
      expect(order).toEqual([...order].sort((a, b) => a - b))
      for (const entry of inside) {
        seen.set(entry.id, (seen.get(entry.id) ?? 0) + 1)
        expect(roomOfItem(plan, entry.id)).toBe(room.id)
      }
    }
    expect(seen.size).toBeGreaterThan(0)
    for (const count of seen.values()) expect(count).toBe(1)
  })
})
