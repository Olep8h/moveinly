import { describe, expect, it } from 'vitest'
import { createEditorStore } from './editorStore'

const SOFA = {
  kind: 'sofa',
  name: 'Sofa',
  width: 2200,
  depth: 950,
  height: 850,
  color: '#fbc1b8',
}

/** A room with a door, a column and a sofa. */
function setup() {
  const store = createEditorStore()
  const get = () => store.getState()
  get().setCanvasSize({ width: 800, height: 600 })
  const room = get().addRectRoom({ x: 0, y: 0 }, { x: 6000, y: 4000 }, 'Room')
  get().setTool('door')
  const door = get().placeOpening({ x: 1000, y: 0 }, 0)
  get().setTool('select')
  const column = get().addStructure({ x: 5000, y: 3000 })
  const item = get().addItem(SOFA, { x: 2500, y: 2000 })
  if (!room || !door) throw new Error('not built')
  return { get, room, door, column, item }
}

describe('duplicateSelection', () => {
  it('copies the selected item, column or door and returns the copy', () => {
    const { get, door, column, item } = setup()
    get().select({ kind: 'item', id: item })
    const itemCopy = get().duplicateSelection()
    expect(get().plan.items.map((entry) => entry.id)).toEqual([item, itemCopy])

    get().select({ kind: 'structure', id: column })
    const columnCopy = get().duplicateSelection()
    expect(get().plan.structures.map((entry) => entry.id)).toEqual([
      column,
      columnCopy,
    ])

    get().select({ kind: 'opening', id: door })
    const doorCopy = get().duplicateSelection()
    expect(get().plan.openings.map((entry) => entry.id)).toEqual([
      door,
      doorCopy,
    ])
  })

  it('refuses to copy a door into a locked wall, but copies a locked door in a free one', () => {
    const { get, room, door } = setup()
    get().select({ kind: 'opening', id: door })
    get().toggleSelectionLock()
    expect(get().duplicateSelection()).not.toBeNull()
    get().setLocked({ kind: 'room', id: room }, true)
    const plan = get().plan
    get().select({ kind: 'opening', id: door })
    expect(get().duplicateSelection()).toBeNull()
    expect(get().plan).toBe(plan)
    expect(get().notice).toBe('locked')
  })

  it('does nothing for a room or with nothing selected', () => {
    const { get, room } = setup()
    const plan = get().plan
    get().select({ kind: 'room', id: room })
    expect(get().duplicateSelection()).toBeNull()
    get().select(null)
    expect(get().duplicateSelection()).toBeNull()
    expect(get().plan).toBe(plan)
  })
})

describe('rotateSelection', () => {
  it('turns the selected item or column', () => {
    const { get, column, item } = setup()
    get().select({ kind: 'item', id: item })
    expect(get().rotateSelection(90)).toBe(true)
    expect(get().plan.items[0]?.rotation).toBe(90)

    get().select({ kind: 'structure', id: column })
    expect(get().rotateSelection(-15)).toBe(true)
    expect(get().plan.structures[0]?.rotation).toBe(345)
  })

  it('is false for what cannot be turned', () => {
    const { get, room, door } = setup()
    const plan = get().plan
    get().select({ kind: 'room', id: room })
    expect(get().rotateSelection(90)).toBe(false)
    get().select({ kind: 'opening', id: door })
    expect(get().rotateSelection(90)).toBe(false)
    get().select(null)
    expect(get().rotateSelection(90)).toBe(false)
    expect(get().plan).toBe(plan)
  })
})
