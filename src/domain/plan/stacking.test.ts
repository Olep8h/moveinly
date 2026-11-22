import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem } from './factory'
import { parsePlan } from './migrations'
import { CURRENT_SCHEMA_VERSION } from './schema'
import {
  moveWithRiders,
  ridersOf,
  rotateWithRiders,
  settleStacking,
  standsOnSurfaces,
  supportUnder,
} from './stacking'
import type { Item, PlanDocument } from './schema'

const make = (
  kind: string,
  name: string,
  at: { x: number; y: number },
  size: { width: number; depth: number; height: number },
): Item => createItem({ kind, name, ...at, ...size, color: '#e0cdbf' })

const table = make(
  'table',
  'Coffee table',
  { x: 2000, y: 1500 },
  { width: 1100, depth: 600, height: 450 },
)
const lamp = make(
  'table_lamp',
  'Table lamp',
  { x: 2000, y: 1500 },
  { width: 250, depth: 250, height: 450 },
)
const stool = make(
  'chair',
  'Stool',
  { x: 2000, y: 1500 },
  { width: 350, depth: 350, height: 400 },
)
const rug = make(
  'rug',
  'Rug',
  { x: 2000, y: 1500 },
  { width: 2000, depth: 1400, height: 20 },
)
const plan = (...items: Item[]): PlanDocument => ({
  ...createEmptyPlan(),
  items,
})
const find = (document: PlanDocument, item: Item) => {
  const found = document.items.find((entry) => entry.id === item.id)
  if (!found) throw new Error('no item')
  return found
}

describe('plan schema version 6', () => {
  it('is the current version; a version 5 document needs nothing but the number', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(6)
    const old = { ...plan(table), schemaVersion: 5 }
    expect(parsePlan(old)).toEqual(plan(table))
  })

  it('lets things be locked, an item stand on another and take its size from its product', () => {
    const document = {
      ...plan(table, {
        ...lamp,
        standsOn: table.id,
        elevation: 450,
        locked: true,
        sizeFromProduct: true,
      }),
    }
    expect(() => parsePlan(document)).not.toThrow()
  })

  it('refuses an item that stands on nothing, on itself, or in a circle', () => {
    expect(() => parsePlan(plan({ ...lamp, standsOn: 'gone' }))).toThrow()
    expect(() => parsePlan(plan({ ...lamp, standsOn: lamp.id }))).toThrow()
    expect(() =>
      parsePlan(
        plan({ ...table, standsOn: lamp.id }, { ...lamp, standsOn: table.id }),
      ),
    ).toThrow()
  })
})

describe('settleStacking', () => {
  it('stands a table lamp on the table it is over, and leaves a stool on the floor', () => {
    const settled = settleStacking(plan(rug, table, lamp, stool))
    expect(find(settled, lamp)).toMatchObject({
      standsOn: table.id,
      elevation: 450,
    })
    expect(find(settled, stool).elevation).toBe(0)
    expect(find(settled, stool)).not.toHaveProperty('standsOn')
    // Nothing more to do: the very same plan comes back.
    expect(settleStacking(settled)).toBe(settled)
  })

  it('does not stand a lamp on a rug, nor on what leaves it no room under the ceiling', () => {
    expect(find(settleStacking(plan(rug, lamp)), lamp)).not.toHaveProperty(
      'standsOn',
    )
    const wardrobe = make(
      'wardrobe',
      'Wardrobe',
      { x: 2000, y: 1500 },
      { width: 1500, depth: 600, height: 2400 },
    )
    expect(find(settleStacking(plan(wardrobe, lamp)), lamp).elevation).toBe(0)
  })

  it('keeps what stands on something at the height of its top', () => {
    const tall = { ...table, height: 700 }
    const settled = settleStacking(
      plan(tall, { ...lamp, standsOn: table.id, elevation: 450 }),
    )
    expect(find(settled, lamp).elevation).toBe(700)
  })

  it('puts down what no longer has anything under it', () => {
    const moved = { ...lamp, standsOn: table.id, elevation: 450, x: 5000 }
    const settled = settleStacking(plan(table, moved))
    expect(find(settled, lamp).elevation).toBe(0)
    expect(find(settled, lamp)).not.toHaveProperty('standsOn')
    // The table is gone: the same.
    const orphan = settleStacking(
      plan({ ...lamp, standsOn: 'gone', elevation: 450 }),
    )
    expect(find(orphan, lamp)).toMatchObject({ elevation: 0 })
    expect(find(orphan, lamp)).not.toHaveProperty('standsOn')
  })

  it('stacks more than two: a lamp on a box on a table', () => {
    const box = make(
      'generic',
      'Box',
      { x: 2000, y: 1500 },
      { width: 400, depth: 300, height: 200 },
    )
    const settled = settleStacking(
      plan(
        table,
        { ...box, standsOn: table.id },
        { ...lamp, standsOn: box.id },
      ),
    )
    expect(find(settled, box).elevation).toBe(450)
    expect(find(settled, lamp).elevation).toBe(650)
  })

  it('leaves alone a lamp the user has hung at a height of their own', () => {
    const raised = { ...lamp, elevation: 1200 }
    expect(settleStacking(plan(table, raised)).items[1]).toBe(raised)
  })
})

describe('what stands on a thing goes where it goes', () => {
  const stacked = settleStacking(plan(table, lamp))

  it('moves with it', () => {
    const moved = moveWithRiders(stacked, table.id, { x: 300, y: -200 })
    expect(find(moved, table)).toMatchObject({ x: 2300, y: 1300 })
    expect(find(moved, lamp)).toMatchObject({
      x: 2300,
      y: 1300,
      standsOn: table.id,
    })
    expect(ridersOf(moved, table.id).map((item) => item.id)).toEqual([lamp.id])
  })

  it('turns with it, about its centre', () => {
    const offCentre = settleStacking(plan(table, { ...lamp, x: 2400 }))
    const turned = rotateWithRiders(offCentre, table.id, 90)
    // 400 mm to the right of the centre becomes 400 mm below it.
    expect(find(turned, lamp)).toMatchObject({ x: 2000, y: 1900, rotation: 90 })
    expect(find(turned, table).rotation).toBe(90)
  })

  it('moving the lamp alone leaves the table where it is', () => {
    const moved = moveWithRiders(stacked, lamp.id, { x: 100, y: 0 })
    expect(find(moved, table).x).toBe(2000)
    expect(find(moved, lamp).x).toBe(2100)
  })
})

describe('supportUnder', () => {
  it('finds the highest thing under the middle of an item', () => {
    const shelf = {
      ...make(
        'shelf',
        'Shelf',
        { x: 2000, y: 1500 },
        { width: 800, depth: 300, height: 30 },
      ),
      elevation: 1000,
    }
    expect(supportUnder(plan(table, shelf, lamp), lamp)?.id).toBe(table.id)
    // From above the shelf, the shelf is what it comes down on.
    expect(
      supportUnder(plan(table, shelf, lamp), { ...lamp, elevation: 1500 })?.id,
    ).toBe(shelf.id)
    expect(supportUnder(plan(lamp), lamp)).toBeNull()
  })

  it('knows which kinds of thing are put on other things', () => {
    expect(standsOnSurfaces('table_lamp')).toBe(true)
    expect(standsOnSurfaces('chair')).toBe(false)
  })
})
