import { describe, expect, it } from 'vitest'
import { createEditorStore } from './editorStore'

const SOFA = {
  kind: 'sofa',
  name: 'Sofa',
  width: 2000,
  depth: 900,
  height: 800,
  color: '#fbc1b8',
}
const LAMP = {
  kind: 'table_lamp',
  name: 'Lamp',
  width: 300,
  depth: 300,
  height: 400,
  color: '#ffffff',
}
const TABLE = {
  kind: 'table',
  name: 'Table',
  width: 1200,
  depth: 800,
  height: 750,
  color: '#ffffff',
}

function setup() {
  const store = createEditorStore()
  const get = () => store.getState()
  get().setCanvasSize({ width: 800, height: 600 })
  // Inner contour from (0, 0) to (4000, 3000).
  get().addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room 1')
  const sofa = get().addItem(SOFA, { x: 1500, y: 1000 })
  const item = (id: string) => {
    const found = get().plan.items.find((entry) => entry.id === id)
    if (!found) throw new Error('no item')
    return found
  }
  return { get, sofa, item }
}

describe('placing an item by what is around it', () => {
  it('centres it between the walls, in one undo step', () => {
    const { get, sofa, item } = setup()
    expect(get().alignItem(sofa, { kind: 'centre', axis: 'x' })).toBe(true)
    expect(item(sofa)).toMatchObject({ x: 2000, y: 1000 })
    expect(get().alignItem(sofa, { kind: 'centre', axis: 'y' })).toBe(true)
    expect(item(sofa)).toMatchObject({ x: 2000, y: 1500 })
    // Already there: done, and nothing to undo is added.
    expect(get().alignItem(sofa, { kind: 'centre', axis: 'y' })).toBe(true)
    get().undo()
    expect(item(sofa)).toMatchObject({ x: 2000, y: 1000 })
  })

  it('pushes it against a wall and puts it at an exact distance from one', () => {
    const { get, sofa, item } = setup()
    get().alignItem(sofa, { kind: 'flush', side: 'left' })
    expect(item(sofa).x).toBe(1000)
    get().alignItem(sofa, { kind: 'flush', side: 'bottom' })
    expect(item(sofa).y).toBe(2550)
    expect(
      get().alignItem(sofa, { kind: 'offset', side: 'right', distance: 250 }),
    ).toBe(true)
    expect(item(sofa).x).toBe(2750)
    expect(
      get().alignItem(sofa, { kind: 'offset', side: 'right', distance: -5 }),
    ).toBe(false)
  })

  it('says so when there is no wall on that side', () => {
    const { get, item } = setup()
    const outside = get().addItem(SOFA, { x: 9000, y: 1500 })
    expect(get().alignItem(outside, { kind: 'flush', side: 'right' })).toBe(
      false,
    )
    expect(get().notice).toBe('no-wall-there')
    expect(item(outside).x).toBe(9000)
    expect(get().alignItem('gone', { kind: 'centre', axis: 'x' })).toBe(false)
  })

  it('lines it up with another piece', () => {
    const { get, sofa, item } = setup()
    const table = get().addItem(TABLE, { x: 3000, y: 2400 })
    expect(
      get().alignItem(table, { kind: 'with', otherId: sofa, mode: 'left' }),
    ).toBe(true)
    // The sofa's left side is at 500; the table is 1200 wide.
    expect(item(table)).toMatchObject({ x: 1100, y: 2400 })
    get().alignItem(table, { kind: 'with', otherId: sofa, mode: 'centre-x' })
    expect(item(table).x).toBe(1500)
    expect(
      get().alignItem(table, { kind: 'with', otherId: table, mode: 'left' }),
    ).toBe(false)
    expect(
      get().alignItem(table, { kind: 'with', otherId: 'gone', mode: 'left' }),
    ).toBe(false)
  })

  it('takes what stands on the item with it', () => {
    const { get, item } = setup()
    const table = get().addItem(TABLE, { x: 3000, y: 2400 })
    const lamp = get().addItem(LAMP, { x: 3200, y: 2400 })
    expect(item(lamp).standsOn).toBe(table)
    get().alignItem(table, { kind: 'flush', side: 'right' })
    expect(item(table).x).toBe(3400)
    expect(item(lamp)).toMatchObject({ x: 3600, standsOn: table })
  })

  it('does not move a locked item, and says why', () => {
    const { get, sofa, item } = setup()
    get().setLocked({ kind: 'item', id: sofa }, true)
    expect(get().alignItem(sofa, { kind: 'centre', axis: 'x' })).toBe(false)
    expect(item(sofa).x).toBe(1500)
    expect(get().notice).toBe('locked')
  })

  it('keeps the lines of a drag, and drops them', () => {
    const { get } = setup()
    const before = get().guides
    get().setGuides([])
    expect(get().guides).toBe(before)
    get().setGuides([{ axis: 'x', at: 2000, kind: 'between-walls' }])
    expect(get().guides).toHaveLength(1)
    get().setGuides([])
    expect(get().guides).toEqual([])
  })
})
