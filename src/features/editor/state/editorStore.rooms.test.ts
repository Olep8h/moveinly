import { describe, expect, it } from 'vitest'
import { planSchema, polygonArea } from '#/domain'
import { MIN_ROOM_SIDE_MM, createEditorStore } from './editorStore'

const xy = (points: ReadonlyArray<{ x: number; y: number }>) =>
  points.map((p) => [p.x, p.y])

function storeWithRoom() {
  const store = createEditorStore()
  const id = store
    .getState()
    .addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room 1')
  if (!id) throw new Error('room was not created')
  return { store, id }
}

describe('tools', () => {
  it('starts with the select tool and nothing selected', () => {
    const state = createEditorStore().getState()
    expect(state.tool).toBe('select')
    expect(state.selectedRoomId).toBeNull()
    expect(state.draftRect).toBeNull()
  })

  it('drops the draft when the tool changes', () => {
    const store = createEditorStore()
    store.getState().setTool('rect')
    store.getState().setDraftRect({ a: { x: 0, y: 0 }, b: { x: 100, y: 100 } })
    store.getState().setTool('select')
    expect(store.getState().draftRect).toBeNull()
  })
})

describe('drawing tools', () => {
  it('clear the selection, so its handles do not get in the way of drawing', () => {
    const { store, id } = storeWithRoom()
    store.getState().setTool('select')
    expect(store.getState().selectedRoomId).toBe(id)
    store.getState().setTool('polygon')
    expect(store.getState().selectedRoomId).toBeNull()
  })
})

describe('addRectRoom', () => {
  it('adds a room from two opposite corners, in any order', () => {
    const store = createEditorStore()
    const id = store
      .getState()
      .addRectRoom({ x: 4000, y: 3000 }, { x: 1000, y: 500 }, 'Kitchen')
    const { plan } = store.getState()
    expect(plan.rooms).toHaveLength(1)
    expect(plan.rooms[0]).toMatchObject({ id, name: 'Kitchen' })
    expect(xy(plan.rooms[0].points)).toEqual([
      [1000, 500],
      [4000, 500],
      [4000, 3000],
      [1000, 3000],
    ])
    expect(planSchema.safeParse(plan).success).toBe(true)
  })

  it('selects the new room, returns to the select tool and clears the draft', () => {
    const store = createEditorStore()
    store.getState().setTool('rect')
    store
      .getState()
      .setDraftRect({ a: { x: 0, y: 0 }, b: { x: 4000, y: 3000 } })
    const id = store
      .getState()
      .addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room 1')
    expect(store.getState()).toMatchObject({
      selectedRoomId: id,
      tool: 'select',
      draftRect: null,
    })
  })

  it('refuses a room with a side shorter than the minimum', () => {
    const store = createEditorStore()
    const tooNarrow = store
      .getState()
      .addRectRoom(
        { x: 0, y: 0 },
        { x: MIN_ROOM_SIDE_MM - 1, y: 3000 },
        'Room 1',
      )
    expect(tooNarrow).toBeNull()
    expect(store.getState().plan.rooms).toEqual([])
    expect(
      store
        .getState()
        .addRectRoom(
          { x: 0, y: 0 },
          { x: MIN_ROOM_SIDE_MM, y: 3000 },
          'Room 1',
        ),
    ).not.toBeNull()
  })

  it('does not mutate the previous plan', () => {
    const store = createEditorStore()
    const before = store.getState().plan
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room 1')
    expect(before.rooms).toEqual([])
    expect(store.getState().plan).not.toBe(before)
  })
})

describe('selection', () => {
  it('selects and deselects a room', () => {
    const { store, id } = storeWithRoom()
    store.getState().selectRoom(null)
    expect(store.getState().selectedRoomId).toBeNull()
    store.getState().selectRoom(id)
    expect(store.getState().selectedRoomId).toBe(id)
  })

  it('ignores an unknown room id', () => {
    const { store, id } = storeWithRoom()
    store.getState().selectRoom('nope')
    expect(store.getState().selectedRoomId).toBe(id)
  })
})

describe('moveRoom', () => {
  it('moves every point of the room', () => {
    const { store, id } = storeWithRoom()
    store.getState().moveRoom(id, { x: 500, y: -250 })
    expect(xy(store.getState().plan.rooms[0].points)).toEqual([
      [500, -250],
      [4500, -250],
      [4500, 2750],
      [500, 2750],
    ])
  })

  it('keeps point ids and leaves other rooms alone', () => {
    const { store, id } = storeWithRoom()
    const otherId = store
      .getState()
      .addRectRoom({ x: 6000, y: 0 }, { x: 8000, y: 2000 }, 'Room 2')
    const idsBefore = store.getState().plan.rooms[0].points.map((p) => p.id)
    store.getState().moveRoom(id, { x: 100, y: 100 })
    const { rooms } = store.getState().plan
    expect(rooms[0].points.map((p) => p.id)).toEqual(idsBefore)
    expect(rooms.find((room) => room.id === otherId)?.points[0]).toMatchObject({
      x: 6000,
      y: 0,
    })
  })
})

describe('deleteRoom', () => {
  it('removes the room and clears the selection', () => {
    const { store, id } = storeWithRoom()
    store.getState().deleteRoom(id)
    expect(store.getState().plan.rooms).toEqual([])
    expect(store.getState().selectedRoomId).toBeNull()
  })

  it('keeps the selection when another room is deleted', () => {
    const { store, id } = storeWithRoom()
    const otherId = store
      .getState()
      .addRectRoom({ x: 6000, y: 0 }, { x: 8000, y: 2000 }, 'Room 2')
    store.getState().selectRoom(id)
    store.getState().deleteRoom(otherId ?? '')
    expect(store.getState().selectedRoomId).toBe(id)
    expect(store.getState().plan.rooms).toHaveLength(1)
  })
})

describe('setRoomEdgeLength', () => {
  it('resizes the room along the edge that starts at the given point', () => {
    const { store, id } = storeWithRoom()
    const [topLeft] = store.getState().plan.rooms[0].points
    store.getState().setRoomEdgeLength(id, topLeft.id, 5250)
    const { points } = store.getState().plan.rooms[0]
    expect(xy(points)).toEqual([
      [0, 0],
      [5250, 0],
      [5250, 3000],
      [0, 3000],
    ])
    expect(polygonArea(points)).toBe(5250 * 3000)
  })

  it('ignores a length below the minimum room side and unknown ids', () => {
    const { store, id } = storeWithRoom()
    const before = store.getState().plan
    const [topLeft] = before.rooms[0].points
    store.getState().setRoomEdgeLength(id, topLeft.id, MIN_ROOM_SIDE_MM - 1)
    store.getState().setRoomEdgeLength(id, 'nope', 5000)
    store.getState().setRoomEdgeLength('nope', topLeft.id, 5000)
    expect(store.getState().plan).toBe(before)
  })
})
