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
  it('stands a table lamp on the table it is put over, and leaves a stool on the floor', () => {
    const settled = settleStacking(plan(rug, table, lamp, stool), {
      placed: lamp.id,
    })
    expect(find(settled, lamp)).toMatchObject({
      standsOn: table.id,
      elevation: 450,
    })
    expect(find(settled, stool).elevation).toBe(0)
    // A stool put over a table is under it, not on it.
    expect(settleStacking(plan(table, stool), { placed: stool.id })).toEqual(
      plan(table, stool),
    )
    // Nothing more to do: the very same plan comes back.
    expect(settleStacking(settled)).toBe(settled)
    expect(settleStacking(settled, { placed: lamp.id })).toEqual(settled)
  })

  it('takes up only what was put down, not what something is moved under', () => {
    // A table dragged across a lamp that stands on the floor: the lamp stays where it is.
    const untouched = settleStacking(plan(table, lamp), { placed: table.id })
    expect(find(untouched, lamp).elevation).toBe(0)
    expect(find(untouched, lamp)).not.toHaveProperty('standsOn')
    // And an edit elsewhere takes up nothing either.
    expect(settleStacking(plan(table, lamp))).toEqual(plan(table, lamp))
  })

  it('does not stand a lamp on a rug, on another lamp, nor on what leaves it no room under the ceiling', () => {
    const on = (...items: Item[]) =>
      find(settleStacking(plan(...items, lamp), { placed: lamp.id }), lamp)
    expect(on(rug)).not.toHaveProperty('standsOn')
    expect(on({ ...lamp, id: 'other-lamp' })).not.toHaveProperty('standsOn')
    const wardrobe = make(
      'wardrobe',
      'Wardrobe',
      { x: 2000, y: 1500 },
      { width: 1500, depth: 600, height: 2400 },
    )
    expect(on(wardrobe).elevation).toBe(0)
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
    // Round in a circle: the circle is broken, and what is left is a plan that can be stored.
    const circle = settleStacking(
      plan({ ...table, standsOn: lamp.id }, { ...lamp, standsOn: table.id }),
    )
    expect(() => parsePlan(circle)).not.toThrow()
    expect(circle.items.some((item) => item.standsOn === undefined)).toBe(true)
  })

  it('keeps a thing linked while its support is being resized under it', () => {
    const narrow = { ...table, width: 300 }
    const off = { ...lamp, x: 2400, standsOn: table.id, elevation: 450 }
    const during = settleStacking(plan(narrow, off), { keepLinks: true })
    expect(find(during, lamp)).toMatchObject({
      standsOn: table.id,
      elevation: 450,
    })
    expect(find(settleStacking(during), lamp).elevation).toBe(0)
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
    // A lamp that stands on the table and is dragged over the box goes up onto the box.
    const dragged = settleStacking(
      plan(
        table,
        { ...box, standsOn: table.id, elevation: 450 },
        { ...lamp, standsOn: table.id, elevation: 450 },
      ),
      { placed: lamp.id },
    )
    expect(find(dragged, lamp)).toMatchObject({
      standsOn: box.id,
      elevation: 650,
    })
  })

  it('leaves alone a lamp the user has put on the floor, or hung at a height of their own', () => {
    const raised = { ...lamp, elevation: 1200 }
    expect(settleStacking(plan(table, raised)).items[1]).toBe(raised)
    expect(
      settleStacking(plan(table, raised), { placed: raised.id }).items[1],
    ).toBe(raised)
    // On the floor under the table, and nothing was moved: it stays there.
    expect(settleStacking(plan(table, lamp)).items[1]).toBe(lamp)
  })

  it('puts an older plan right when it is opened', () => {
    // Left on the floor under the table; and one written at the height of the table without a link.
    const second = { ...lamp, id: 'second', x: 2300, elevation: 450 }
    const opened = settleStacking(plan(table, lamp, second), { placed: 'all' })
    expect(find(opened, lamp)).toMatchObject({
      standsOn: table.id,
      elevation: 450,
    })
    expect(find(opened, second)).toMatchObject({
      standsOn: table.id,
      elevation: 450,
    })
  })

  it('is quick on a large plan', () => {
    const many = Array.from({ length: 2000 }, (_unused, index) => ({
      ...table,
      id: `table-${index}`,
      x: index * 2000,
    }))
    const lamps = many.slice(0, 500).map((under, index) => ({
      ...lamp,
      id: `lamp-${index}`,
      x: under.x,
      standsOn: under.id,
      elevation: 450,
    }))
    const large = plan(...many, ...lamps)
    const started = performance.now()
    expect(settleStacking(large)).toBe(large)
    expect(performance.now() - started).toBeLessThan(200)
  })
})

describe('what stands on a thing goes where it goes', () => {
  const stacked = settleStacking(plan(table, lamp), { placed: lamp.id })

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
    const offCentre = settleStacking(plan(table, { ...lamp, x: 2400 }), {
      placed: lamp.id,
    })
    const turned = rotateWithRiders(offCentre, table.id, 90)
    // 400 mm to the right of the centre becomes 400 mm below it.
    expect(find(turned, lamp)).toMatchObject({ x: 2000, y: 1900, rotation: 90 })
    expect(find(turned, table).rotation).toBe(90)
  })

  it('does not drift when it is turned in many small steps of one gesture', () => {
    const offCentre = settleStacking(
      plan(table, { ...lamp, x: 2400, y: 1700 }),
      { placed: lamp.id },
    )
    let current = offCentre
    for (let degrees = 1; degrees <= 360; degrees++)
      current = rotateWithRiders(current, table.id, degrees, offCentre)
    expect(find(current, lamp)).toMatchObject({ x: 2400, y: 1700, rotation: 0 })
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
