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

function storeWithRoom() {
  const store = createEditorStore()
  store.getState().setCanvasSize({ width: 800, height: 600 })
  const roomId = store
    .getState()
    .addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room')
  if (roomId === null) throw new Error('room was not added')
  return { store, roomId }
}

describe('undo and redo', () => {
  it('has nothing to undo on a new plan', () => {
    const store = createEditorStore()
    expect(store.getState().canUndo).toBe(false)
    expect(store.getState().canRedo).toBe(false)
    store.getState().undo()
    expect(store.getState().plan.rooms).toEqual([])
  })

  it('takes back the last change and brings it back again', () => {
    const { store, roomId } = storeWithRoom()
    const withRoom = store.getState().plan
    store.getState().moveRoom(roomId, { x: 500, y: 0 })
    const moved = store.getState().plan

    store.getState().undo()
    expect(store.getState().plan).toEqual(withRoom)
    expect(store.getState().canRedo).toBe(true)

    store.getState().redo()
    expect(store.getState().plan).toEqual(moved)
    expect(store.getState().canRedo).toBe(false)

    store.getState().undo()
    store.getState().undo()
    expect(store.getState().plan.rooms).toEqual([])
    expect(store.getState().canUndo).toBe(false)
  })

  it('forgets the redo steps once the plan is changed again', () => {
    const { store, roomId } = storeWithRoom()
    store.getState().moveRoom(roomId, { x: 500, y: 0 })
    store.getState().undo()
    store.getState().moveRoom(roomId, { x: 0, y: 700 })
    expect(store.getState().canRedo).toBe(false)
    store.getState().redo()
    expect(store.getState().plan.rooms[0].points[0]).toMatchObject({
      x: 0,
      y: 700,
    })
  })

  it('treats everything between the start and the end of a gesture as one step', () => {
    const { store, roomId } = storeWithRoom()
    store.getState().beginHistoryGroup()
    store.getState().moveRoom(roomId, { x: 100, y: 0 })
    store.getState().moveRoom(roomId, { x: 100, y: 0 })
    store.getState().moveRoom(roomId, { x: 100, y: 50 })
    store.getState().endHistoryGroup()
    store.getState().moveRoom(roomId, { x: 1000, y: 0 })

    store.getState().undo()
    expect(store.getState().plan.rooms[0].points[0]).toMatchObject({
      x: 300,
      y: 50,
    })
    store.getState().undo()
    expect(store.getState().plan.rooms[0].points[0]).toMatchObject({
      x: 0,
      y: 0,
    })
  })

  it('does not record a gesture that changed nothing', () => {
    const { store } = storeWithRoom()
    store.getState().beginHistoryGroup()
    store.getState().endHistoryGroup()
    store.getState().undo()
    expect(store.getState().plan.rooms).toEqual([])
  })

  it('clears a selection that points at something the step removed', () => {
    const { store } = storeWithRoom()
    const itemId = store.getState().addItem(SOFA)
    expect(store.getState().selection).toEqual({ kind: 'item', id: itemId })
    store.getState().undo()
    expect(store.getState().plan.items).toEqual([])
    expect(store.getState().selection).toBeNull()
    expect(store.getState().collidingItemIds.size).toBe(0)
  })

  it('keeps the selection when the selected thing is still there', () => {
    const { store, roomId } = storeWithRoom()
    store.getState().moveRoom(roomId, { x: 500, y: 0 })
    store.getState().undo()
    expect(store.getState().selection).toEqual({ kind: 'room', id: roomId })
  })

  it('drops whatever was being drawn', () => {
    const { store } = storeWithRoom()
    store.getState().setTool('wall')
    store.getState().setDraftWall({ a: { x: 0, y: 0 }, b: { x: 900, y: 0 } })
    store.getState().undo()
    expect(store.getState().draftWall).toBeNull()
  })

  it('leaves the plan image alone: it is set up, not drawn', () => {
    const { store, roomId } = storeWithRoom()
    const underlay = {
      imageId: 'image',
      x: 0,
      y: 0,
      mmPerPixel: 10,
      opacity: 0.5,
      locked: false,
    }
    store.setState((state) => ({ plan: { ...state.plan, underlay } }))
    store.getState().setUnderlayOpacity(0.8)
    store.getState().moveRoom(roomId, { x: 500, y: 0 })

    // One step back undoes the move, not the opacity; the image stays as it is now.
    store.getState().undo()
    expect(store.getState().plan.rooms[0].points[0]).toMatchObject({ x: 0 })
    expect(store.getState().plan.underlay).toMatchObject({ opacity: 0.8 })
    store.getState().undo()
    expect(store.getState().plan.rooms).toEqual([])
    expect(store.getState().plan.underlay).toMatchObject({ opacity: 0.8 })
  })

  it('keeps a bounded number of steps', () => {
    const { store, roomId } = storeWithRoom()
    for (let step = 0; step < 250; step++)
      store.getState().moveRoom(roomId, { x: 10, y: 0 })
    let undone = 0
    while (store.getState().canUndo) {
      store.getState().undo()
      undone += 1
    }
    expect(undone).toBe(200)
  })
})
