import { describe, expect, it } from 'vitest'
import { planSchema, polygonArea } from '#/domain'
import {
  MAX_EDGE_LENGTH_MM,
  MIN_EDGE_LENGTH_MM,
  MIN_ROOM_SIDE_MM,
  createEditorStore,
} from './editorStore'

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

describe('setTool', () => {
  it('keeps the draft when the active tool is chosen again', () => {
    const store = createEditorStore()
    store.getState().setTool('polygon')
    store.getState().addDraftPolygonPoint({ x: 0, y: 0 })
    store.getState().setTool('polygon')
    expect(store.getState().draftPolygon?.points).toHaveLength(1)
  })
})

describe('room numbering', () => {
  it('counts created rooms and never reuses a number after a delete', () => {
    const store = createEditorStore()
    expect(store.getState().roomsCreated).toBe(0)
    const first = store
      .getState()
      .addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room 1')
    store
      .getState()
      .addRectRoom({ x: 5000, y: 0 }, { x: 8000, y: 3000 }, 'Room 2')
    store.getState().deleteRoom(first ?? '')
    expect(store.getState().roomsCreated).toBe(2)

    store.getState().setTool('polygon')
    for (const point of [
      { x: 0, y: 5000 },
      { x: 2000, y: 5000 },
      { x: 0, y: 7000 },
    ]) {
      store.getState().addDraftPolygonPoint(point)
    }
    store.getState().finishDraftPolygon('Room 3')
    expect(store.getState().roomsCreated).toBe(3)
  })

  it('does not count a refused room', () => {
    const store = createEditorStore()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 10, y: 10 }, 'Room 1')
    expect(store.getState().roomsCreated).toBe(0)
  })
})

describe('pan key', () => {
  it('is tracked in the store', () => {
    const store = createEditorStore()
    expect(store.getState().isPanKeyHeld).toBe(false)
    store.getState().setPanKeyHeld(true)
    expect(store.getState().isPanKeyHeld).toBe(true)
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
    expect(store.getState().setRoomEdgeLength(id, topLeft.id, 5250)).toBe(true)
    const { points } = store.getState().plan.rooms[0]
    expect(xy(points)).toEqual([
      [0, 0],
      [5250, 0],
      [5250, 3000],
      [0, 3000],
    ])
    expect(polygonArea(points)).toBe(5250 * 3000)
  })

  it('refuses a length outside the allowed range and unknown ids', () => {
    const { store, id } = storeWithRoom()
    const before = store.getState().plan
    const [topLeft] = before.rooms[0].points
    const { setRoomEdgeLength } = store.getState()
    expect(setRoomEdgeLength(id, topLeft.id, MIN_EDGE_LENGTH_MM - 1)).toBe(
      false,
    )
    expect(setRoomEdgeLength(id, topLeft.id, MAX_EDGE_LENGTH_MM + 1)).toBe(
      false,
    )
    expect(setRoomEdgeLength(id, topLeft.id, NaN)).toBe(false)
    expect(setRoomEdgeLength(id, 'nope', 5000)).toBe(false)
    expect(setRoomEdgeLength('nope', topLeft.id, 5000)).toBe(false)
    expect(store.getState().plan).toBe(before)
  })

  it('accepts a short jog and the current length', () => {
    const { store, id } = storeWithRoom()
    const [topLeft] = store.getState().plan.rooms[0].points
    expect(store.getState().setRoomEdgeLength(id, topLeft.id, 150)).toBe(true)
    expect(store.getState().setRoomEdgeLength(id, topLeft.id, 150)).toBe(true)
  })
})

describe('renameRoom', () => {
  it('renames a room, trimming the name, as one undoable step', () => {
    const store = createEditorStore()
    const id = store
      .getState()
      .addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room 1')
    if (id === null) throw new Error('room was not added')
    store.getState().renameRoom(id, '  Bedroom  ')
    expect(store.getState().plan.rooms[0].name).toBe('Bedroom')
    // The same name again is not a step.
    store.getState().renameRoom(id, 'Bedroom')
    store.getState().undo()
    expect(store.getState().plan.rooms[0].name).toBe('Room 1')
  })
})

describe('setRoomBudget', () => {
  const budget = { amount: 3_000_000, currency: 'CZK' }

  it('sets a budget as one undoable step, and clears it with null', () => {
    const { store, id } = storeWithRoom()
    expect(store.getState().setRoomBudget(id, budget)).toBe(true)
    expect(store.getState().plan.rooms[0].budget).toEqual(budget)
    expect(store.getState().setRoomBudget(id, null)).toBe(true)
    expect(store.getState().plan.rooms[0]).not.toHaveProperty('budget')
    store.getState().undo()
    expect(store.getState().plan.rooms[0].budget).toEqual(budget)
    store.getState().undo()
    expect(store.getState().plan.rooms[0]).not.toHaveProperty('budget')
    expect(store.getState().plan.rooms[0].name).toBe('Room 1')
  })

  it('works on a locked room without the locked notice', () => {
    const { store, id } = storeWithRoom()
    store.getState().setLocked({ kind: 'room', id }, true)
    expect(store.getState().setRoomBudget(id, budget)).toBe(true)
    expect(store.getState().plan.rooms[0].budget).toEqual(budget)
    expect(store.getState().notice).toBeNull()
    expect(store.getState().plan.rooms[0].locked).toBe(true)
  })

  it('returns false for an unknown room, and for a budget the schema refuses', () => {
    const { store, id } = storeWithRoom()
    const before = store.getState().plan
    expect(store.getState().setRoomBudget('nope', budget)).toBe(false)
    expect(
      store.getState().setRoomBudget(id, { amount: 0, currency: 'CZK' }),
    ).toBe(false)
    expect(
      store.getState().setRoomBudget(id, { amount: 10.5, currency: 'CZK' }),
    ).toBe(false)
    expect(
      store.getState().setRoomBudget(id, { amount: 100, currency: 'czk' }),
    ).toBe(false)
    expect(store.getState().plan).toBe(before)
    expect(planSchema.safeParse(store.getState().plan).success).toBe(true)
  })
})
