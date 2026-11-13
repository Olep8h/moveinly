import { describe, expect, it } from 'vitest'
import { DEFAULT_PARTITION_THICKNESS, parsePlan } from '#/domain'
import { createEditorStore } from './editorStore'

function storeWithWall() {
  const store = createEditorStore()
  const id = store.getState().addWall({ x: 0, y: 0 }, { x: 2000, y: 0 })
  if (id === null) throw new Error('wall was not added')
  return { store, id }
}

function wallOf(store: ReturnType<typeof createEditorStore>, id: string) {
  const wall = store.getState().plan.walls.find((w) => w.id === id)
  if (!wall) throw new Error('wall not found')
  return wall
}

describe('free walls', () => {
  it('adds a wall, selects it and returns to the Select tool', () => {
    const store = createEditorStore()
    store.getState().setTool('wall')
    store.getState().setDraftWall({ a: { x: 0, y: 0 }, b: { x: 10, y: 0 } })
    const id = store.getState().addWall({ x: 0.4, y: 0 }, { x: 2000, y: 0.2 })

    const state = store.getState()
    expect(state.plan.walls).toEqual([
      {
        id,
        a: { x: 0, y: 0 },
        b: { x: 2000, y: 0 },
        thickness: DEFAULT_PARTITION_THICKNESS,
      },
    ])
    expect(state.selection).toEqual({ kind: 'wall', id })
    expect(state.tool).toBe('select')
    expect(state.draftWall).toBeNull()
    expect(() => parsePlan(state.plan)).not.toThrow()
  })

  it('refuses a wall that is too short to be one', () => {
    const store = createEditorStore()
    expect(store.getState().addWall({ x: 0, y: 0 }, { x: 50, y: 0 })).toBeNull()
    expect(store.getState().plan.walls).toEqual([])
  })

  it('selecting a wall clears the selected room, and the other way round', () => {
    const { store, id } = storeWithWall()
    const roomId = store
      .getState()
      .addRectRoom({ x: 0, y: 1000 }, { x: 3000, y: 4000 }, 'Room')
    expect(store.getState().selection).toEqual({ kind: 'room', id: roomId })
    expect(store.getState().selectedRoomId).toBe(roomId)

    store.getState().select({ kind: 'wall', id })
    expect(store.getState().selectedRoomId).toBeNull()

    store.getState().selectRoom(roomId)
    expect(store.getState().selection).toEqual({ kind: 'room', id: roomId })
  })

  it('ignores a selection that does not exist', () => {
    const { store, id } = storeWithWall()
    store.getState().select({ kind: 'wall', id: 'missing' })
    expect(store.getState().selection).toEqual({ kind: 'wall', id })
  })

  it('moves a wall', () => {
    const { store, id } = storeWithWall()
    store.getState().moveWall(id, { x: 100, y: -50 })
    expect(wallOf(store, id)).toMatchObject({
      a: { x: 100, y: -50 },
      b: { x: 2100, y: -50 },
    })
  })

  it('moves one end of a wall', () => {
    const { store, id } = storeWithWall()
    store.getState().moveWallEnd(id, 'b', { x: 2000, y: 1500.4 })
    expect(wallOf(store, id)).toMatchObject({
      a: { x: 0, y: 0 },
      b: { x: 2000, y: 1500 },
    })
  })

  it('does not let an end collapse the wall', () => {
    const { store, id } = storeWithWall()
    store.getState().moveWallEnd(id, 'b', { x: 5, y: 0 })
    expect(wallOf(store, id).b).toEqual({ x: 2000, y: 0 })
  })

  it('sets the length of a wall', () => {
    const { store, id } = storeWithWall()
    expect(store.getState().setWallLength(id, 3500)).toBe(true)
    expect(wallOf(store, id).b).toEqual({ x: 3500, y: 0 })
  })

  it('refuses a length out of range', () => {
    const { store, id } = storeWithWall()
    expect(store.getState().setWallLength(id, 50)).toBe(false)
    expect(store.getState().setWallLength(id, 200_000)).toBe(false)
    expect(wallOf(store, id).b).toEqual({ x: 2000, y: 0 })
  })

  it('sets the thickness of a wall within a sane range', () => {
    const { store, id } = storeWithWall()
    expect(store.getState().setWallThickness(id, 250)).toBe(true)
    expect(wallOf(store, id).thickness).toBe(250)
    expect(store.getState().setWallThickness(id, 5)).toBe(false)
    expect(store.getState().setWallThickness(id, 5000)).toBe(false)
    expect(store.getState().setWallThickness(id, 120.5)).toBe(false)
    expect(wallOf(store, id).thickness).toBe(250)
  })

  it('deletes the selected wall', () => {
    const { store } = storeWithWall()
    store.getState().deleteSelection()
    expect(store.getState().plan.walls).toEqual([])
    expect(store.getState().selection).toBeNull()
  })

  it('deletes the selected room through the same action', () => {
    const store = createEditorStore()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 3000, y: 3000 }, 'Room')
    store.getState().deleteSelection()
    expect(store.getState().plan.rooms).toEqual([])
    expect(store.getState().selectedRoomId).toBeNull()
  })

  it('drops the wall draft when the tool changes or the draft is cleared', () => {
    const store = createEditorStore()
    store.getState().setTool('wall')
    store.getState().setDraftWall({ a: { x: 0, y: 0 }, b: { x: 900, y: 0 } })
    store.getState().clearDraft()
    expect(store.getState().draftWall).toBeNull()

    store.getState().setDraftWall({ a: { x: 0, y: 0 }, b: { x: 900, y: 0 } })
    store.getState().setTool('select')
    expect(store.getState().draftWall).toBeNull()
  })

  it('a drawing tool clears the selection', () => {
    const { store } = storeWithWall()
    store.getState().setTool('rect')
    expect(store.getState().selection).toBeNull()
  })
})
