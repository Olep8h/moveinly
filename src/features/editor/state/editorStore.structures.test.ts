import { describe, expect, it } from 'vitest'
import { parsePlan } from '#/domain'
import { createEditorStore } from './editorStore'

type Store = ReturnType<typeof createEditorStore>

function storeWithColumn() {
  const store = createEditorStore()
  store.getState().setCanvasSize({ width: 800, height: 600 })
  store.getState().setTool('column')
  const id = store.getState().addStructure({ x: 1000.4, y: 2000 })
  return { store, id }
}

function columnOf(store: Store, id: string) {
  const column = store.getState().plan.structures.find((s) => s.id === id)
  if (!column) throw new Error('column not found')
  return column
}

describe('columns', () => {
  it('adds a square column of a typical size, selects it and returns to Select', () => {
    const { store, id } = storeWithColumn()
    expect(columnOf(store, id)).toEqual({
      id,
      kind: 'column',
      shape: { kind: 'rect' },
      x: 1000,
      y: 2000,
      rotation: 0,
      width: 300,
      depth: 300,
    })
    expect(store.getState().selection).toEqual({ kind: 'structure', id })
    expect(store.getState().tool).toBe('select')
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('moves, turns, resizes and reshapes a column', () => {
    const { store, id } = storeWithColumn()
    const state = store.getState()
    state.moveStructure(id, { x: 100, y: -50 })
    expect(state.setStructureSize(id, { width: 400, depth: 250 })).toBe(true)
    expect(state.setStructureRotation(id, 405)).toBe(true)
    state.setStructureShape(id, 'ellipse')
    expect(columnOf(store, id)).toMatchObject({
      x: 1100,
      y: 1950,
      width: 400,
      depth: 250,
      rotation: 45,
      shape: { kind: 'ellipse' },
    })
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('refuses sizes and moves that make no sense', () => {
    const { store, id } = storeWithColumn()
    const state = store.getState()
    expect(state.setStructureSize(id, { width: 5 })).toBe(false)
    expect(state.setStructureSize(id, { depth: 20_000 })).toBe(false)
    expect(state.setStructureSize(id, { width: 300.5 })).toBe(false)
    expect(state.setStructureRotation(id, Number.NaN)).toBe(false)
    state.moveStructure(id, { x: Number.NaN, y: 0 })
    expect(columnOf(store, id)).toMatchObject({
      x: 1000,
      width: 300,
      depth: 300,
    })
  })

  it('deletes the selected column, and undo brings it back', () => {
    const { store, id } = storeWithColumn()
    store.getState().deleteSelection()
    expect(store.getState().plan.structures).toEqual([])
    expect(store.getState().selection).toBeNull()
    store.getState().undo()
    expect(columnOf(store, id)).toBeDefined()
    store.getState().undo()
    expect(store.getState().plan.structures).toEqual([])
  })

  it('is part of the walk through the plan, after the walls', () => {
    const { store, id } = storeWithColumn()
    const wallId = store.getState().addWall({ x: 0, y: 0 }, { x: 900, y: 0 })
    store.getState().select(null)
    store.getState().selectNext(1)
    expect(store.getState().selection).toEqual({ kind: 'wall', id: wallId })
    store.getState().selectNext(1)
    expect(store.getState().selection).toEqual({ kind: 'structure', id })
  })

  it('makes furniture that stands in it overlap', () => {
    const { store } = storeWithColumn()
    const itemId = store.getState().addItem(
      {
        kind: 'chair',
        name: 'Chair',
        width: 450,
        depth: 500,
        height: 850,
        color: '#e0cdbf',
      },
      { x: 1100, y: 2000 },
    )
    expect([...store.getState().collidingItemIds]).toEqual([itemId])
  })

  it('is resized and copied like furniture', () => {
    const { store, id } = storeWithColumn()
    const state = store.getState()
    expect(
      state.setStructureFootprint(id, {
        x: 1050,
        y: 2000,
        width: 400,
        depth: 300,
      }),
    ).toBe(true)
    expect(
      state.setStructureFootprint(id, { x: 0, y: 0, width: 2, depth: 300 }),
    ).toBe(false)
    const copyId = state.duplicateStructure(id)
    if (copyId === null) throw new Error('column was not copied')
    expect(columnOf(store, copyId)).toMatchObject({
      x: 2450,
      y: 2000,
      width: 400,
      depth: 300,
    })
    expect(store.getState().selection).toEqual({
      kind: 'structure',
      id: copyId,
    })
    // A second copy of the same column goes past the first one, not on top of it.
    const second = state.duplicateStructure(id)
    expect(second && columnOf(store, second).x).toBe(3850)
    expect(state.duplicateStructure('missing')).toBeNull()
  })
})
