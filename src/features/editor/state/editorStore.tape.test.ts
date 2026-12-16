import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from '#/domain'
import { tapeReading } from '../tape/tapeReading'
import { createEditorStore } from './editorStore'

const item = (name: string, x: number) =>
  createItem({
    kind: 'generic',
    name,
    color: '#cccccc',
    width: 1000,
    depth: 600,
    height: 800,
    x,
    y: 2000,
  })
const table = item('Table', 1500)
const shelf = item('Shelf', 3500)

function open() {
  return createEditorStore({
    plan: {
      ...createEmptyPlan(),
      rooms: [createRectRoom({ x: 0, y: 0, width: 5000, depth: 4000 })],
      items: [table, shelf],
    },
  })
}
const read = (store: ReturnType<typeof open>) =>
  tapeReading(store.getState().plan, store.getState().tape)

describe('the tape measure', () => {
  it('measures between two clicks, and starts again with the third', () => {
    const store = open()
    const before = store.getState().plan
    store.getState().toggleTape()
    expect(store.getState().tool).toBe('tape')
    expect(read(store)).toBeNull()
    store.getState().addTapePoint({ x: 0, y: 0 })
    store.getState().setTapeCursor({ x: 300, y: 400 })
    expect(read(store)).toMatchObject({ distance: 500, isDone: false })
    store.getState().addTapePoint({ x: 600, y: 800 })
    expect(read(store)).toMatchObject({ distance: 1000, isDone: true })
    // The pointer moving on leaves what was measured alone.
    store.getState().setTapeCursor({ x: 9, y: 9 })
    expect(read(store)).toMatchObject({ distance: 1000 })
    store.getState().addTapePoint({ x: 5, y: 5 })
    expect(read(store)).toBeNull()
    expect(store.getState().tape?.a).toEqual({ x: 5, y: 5 })
    expect(store.getState().plan).toBe(before)
    expect(store.getState().canUndo).toBe(false)
  })
  it('from a selected piece goes to the nearest thing, steps on, and gives the piece back', () => {
    const store = open()
    store.getState().select({ kind: 'item', id: table.id })
    store.getState().toggleTape()
    expect(read(store)).toMatchObject({
      distance: 1000,
      between: { from: 'Table' },
    })
    expect(store.getState().nextTapeTarget(1)).toBe(true)
    expect(read(store)?.distance).toBe(1000)
    expect(store.getState().nextTapeTarget(-1)).toBe(true)
    expect(store.getState().nextTapeTarget(-1)).toBe(true)
    expect(read(store)?.distance).toBeGreaterThan(1000)
    store.getState().toggleTape()
    expect(store.getState().tool).toBe('select')
    expect(store.getState().tape).toBeNull()
    expect(store.getState().selection).toEqual({ kind: 'item', id: table.id })
  })
  it('goes with another tool, and steps through nothing without a piece', () => {
    const store = open()
    store.getState().toggleTape()
    expect(store.getState().nextTapeTarget(1)).toBe(false)
    store.getState().setTool('wall')
    expect(store.getState().tape).toBeNull()
  })
  it('shows nothing once the piece is gone', () => {
    const store = open()
    store.getState().select({ kind: 'item', id: table.id })
    store.getState().toggleTape()
    store.getState().deleteItem(table.id)
    expect(read(store)).toBeNull()
  })
})
