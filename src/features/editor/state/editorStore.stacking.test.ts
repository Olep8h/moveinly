import { describe, expect, it } from 'vitest'
import { parsePlan } from '#/domain'
import { createEditorStore } from './editorStore'

const TABLE = {
  kind: 'table',
  name: 'Coffee table',
  width: 1100,
  depth: 600,
  height: 450,
  color: '#e0cdbf',
}
const LAMP = {
  kind: 'table_lamp',
  name: 'Table lamp',
  width: 250,
  depth: 250,
  height: 450,
  color: '#e0cdbf',
}
const BOX = { ...LAMP, kind: 'generic', name: 'Box', height: 200 }

function setup() {
  const store = createEditorStore()
  const get = () => store.getState()
  get().setCanvasSize({ width: 800, height: 600 })
  const table = get().addItem(TABLE, { x: 0, y: 0 })
  const item = (id: string) => {
    const found = get().plan.items.find((entry) => entry.id === id)
    if (!found) throw new Error('no item')
    return found
  }
  return { get, table, item }
}

describe('things that stand on other things', () => {
  it('a lamp put down elsewhere and then dragged over the table stands on it', () => {
    const { get, table, item } = setup()
    const lamp = get().addItem(LAMP, { x: 3000, y: 0 })
    expect(item(lamp).elevation).toBe(0)
    get().moveItem(lamp, { x: -2900, y: 0 })
    expect(item(lamp)).toMatchObject({ standsOn: table, elevation: 450 })
    // Dragged off again, it is back on the floor.
    get().moveItem(lamp, { x: 2000, y: 0 })
    expect(item(lamp).elevation).toBe(0)
    expect(item(lamp)).not.toHaveProperty('standsOn')
    expect(() => parsePlan(get().plan)).not.toThrow()
  })

  it('goes where the table goes, and turns with it', () => {
    const { get, table, item } = setup()
    const lamp = get().addItem(LAMP, { x: 400, y: 0 })
    get().moveItem(table, { x: 1000, y: 500 })
    expect(item(lamp)).toMatchObject({ x: 1400, y: 500, standsOn: table })
    get().rotateItem(table, 90)
    expect(item(lamp)).toMatchObject({ x: 1000, y: 900, rotation: 90 })
    get().setItemRotation(table, 0)
    expect(item(lamp)).toMatchObject({ x: 1400, y: 500, rotation: 0 })
    // One step back is one step: the table and the lamp return together.
    get().undo()
    expect(item(lamp)).toMatchObject({ x: 1000, y: 900 })
    expect(item(table).rotation).toBe(90)
  })

  it('follows the height of the table, and comes down when the table is deleted', () => {
    const { get, table, item } = setup()
    const lamp = get().addItem(LAMP, { x: 0, y: 0 })
    get().setItemSize(table, { height: 700 })
    expect(item(lamp).elevation).toBe(700)
    get().deleteItem(table)
    expect(item(lamp).elevation).toBe(0)
    expect(item(lamp)).not.toHaveProperty('standsOn')
    get().undo()
    expect(item(lamp)).toMatchObject({ standsOn: table, elevation: 700 })
  })

  it('comes down when the table is made too small to hold it', () => {
    const { get, table, item } = setup()
    const lamp = get().addItem(LAMP, { x: 400, y: 0 })
    get().setItemSize(table, { width: 500 })
    expect(item(lamp).elevation).toBe(0)
  })

  it('stands anything on what is under it when asked, and keeps it there', () => {
    const { get, table, item } = setup()
    const box = get().addItem(BOX, { x: 0, y: 0 })
    // A box is not put on tables by itself.
    expect(item(box).elevation).toBe(0)
    expect(get().standItemOn(box)).toBe(true)
    expect(item(box)).toMatchObject({ standsOn: table, elevation: 450 })
    get().moveItem(table, { x: 300, y: 0 })
    expect(item(box).x).toBe(300)
    // A lamp on the box on the table.
    const lamp = get().addItem(LAMP, { x: 300, y: 0 })
    expect(item(lamp)).toMatchObject({ standsOn: box, elevation: 650 })
    // Nothing under: said, and nothing changes.
    const aside = get().addItem(BOX, { x: 5000, y: 0 })
    expect(get().standItemOn(aside)).toBe(false)
    expect(get().notice).toBe('nothing-under')
  })

  it('lets go of what it stood on when a height is typed by hand', () => {
    const { get, table, item } = setup()
    const box = get().addItem(BOX, { x: 0, y: 0 })
    get().standItemOn(box)
    get().setItemSize(box, { elevation: 1200 })
    expect(item(box).elevation).toBe(1200)
    expect(item(box)).not.toHaveProperty('standsOn')
    get().moveItem(table, { x: 300, y: 0 })
    expect(item(box).x).toBe(0)
  })

  it('a copy of a lamp stands on the floor beside the table, a copy of the table has no lamp', () => {
    const { get, table, item } = setup()
    const lamp = get().addItem(LAMP, { x: 0, y: 0 })
    const lampCopy = get().duplicateItem(lamp)
    expect(item(lampCopy ?? '')).not.toHaveProperty('standsOn')
    expect(item(lampCopy ?? '').elevation).toBe(0)
    get().duplicateItem(table)
    expect(get().plan.items.filter((entry) => entry.standsOn)).toHaveLength(1)
    expect(() => parsePlan(get().plan)).not.toThrow()
  })

  it('a table dragged across a lamp on the floor leaves the lamp where it is', () => {
    const { get, table, item } = setup()
    const lamp = get().addItem(LAMP, { x: 2000, y: 0 })
    for (let step = 0; step < 8; step++) get().moveItem(table, { x: 500, y: 0 })
    expect(item(table).x).toBe(4000)
    expect(item(lamp)).toMatchObject({ x: 2000, elevation: 0 })
    expect(item(lamp)).not.toHaveProperty('standsOn')
  })

  it('a lamp sent to the floor stays there until it is moved', () => {
    const { get, table, item } = setup()
    const lamp = get().addItem(LAMP, { x: 0, y: 0 })
    expect(item(lamp).standsOn).toBe(table)
    expect(get().setItemSize(lamp, { elevation: 0 })).toBe(true)
    expect(item(lamp).elevation).toBe(0)
    expect(item(lamp)).not.toHaveProperty('standsOn')
    // Something else changes: it is still on the floor.
    get().setItemSize(table, { height: 500 })
    expect(item(lamp).elevation).toBe(0)
    // Moved, while still over the table: it is put on it again.
    get().moveItem(lamp, { x: 100, y: 0 })
    expect(item(lamp)).toMatchObject({ standsOn: table, elevation: 500 })
  })

  it('keeps a thing on a table that is resized in and back out in one drag', () => {
    const { get, table, item } = setup()
    const lamp = get().addItem(LAMP, { x: 400, y: 0 })
    const start = item(table)
    // Dragged narrower than where the lamp stands, then back: still one gesture.
    get().setItemFootprint(table, { x: 0, y: 0, width: 400, depth: 600 }, start)
    expect(item(lamp).standsOn).toBe(table)
    get().setItemFootprint(
      table,
      { x: 0, y: 0, width: 1100, depth: 600 },
      start,
    )
    get().settleItems()
    expect(item(lamp)).toMatchObject({ standsOn: table, elevation: 450 })
    // Let go while too narrow: the lamp comes down.
    get().setItemFootprint(table, { x: 0, y: 0, width: 400, depth: 600 }, start)
    get().settleItems()
    expect(item(lamp).elevation).toBe(0)
  })

  it('turns what stands on a table from where the turning drag began', () => {
    const { get, table, item } = setup()
    const lamp = get().addItem(LAMP, { x: 400, y: 200 })
    const origin = get().plan
    for (let degrees = 1; degrees <= 360; degrees++)
      get().setItemRotation(table, degrees % 360, origin)
    expect(item(lamp)).toMatchObject({ x: 400, y: 200 })
  })
})
