import { describe, expect, it } from 'vitest'
import { planSchema } from '#/domain'
import { createEditorStore } from './editorStore'

const xy = (points: ReadonlyArray<{ x: number; y: number }>) =>
  points.map((p) => [p.x, p.y])
const L_SHAPE = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 2000 },
  { x: 2000, y: 2000 },
  { x: 2000, y: 4000 },
  { x: 0, y: 4000 },
]

function drafting(points: ReadonlyArray<{ x: number; y: number }>) {
  const store = createEditorStore()
  store.getState().setTool('polygon')
  for (const point of points) store.getState().addDraftPolygonPoint(point)
  return store
}

function storeWithRoom() {
  const store = createEditorStore()
  const id = store
    .getState()
    .addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room 1')
  if (!id) throw new Error('room was not created')
  return {
    store,
    id,
    pointIds: store.getState().plan.rooms[0].points.map((p) => p.id),
  }
}

describe('polygon draft', () => {
  it('collects points and follows the cursor', () => {
    const store = drafting(L_SHAPE.slice(0, 2))
    store.getState().setDraftPolygonCursor({ x: 4000, y: 1500 })
    expect(store.getState().draftPolygon).toEqual({
      points: L_SHAPE.slice(0, 2),
      cursor: { x: 4000, y: 1500 },
      isInvalid: false,
    })
  })

  it('ignores a point equal to the previous one (a double click)', () => {
    const store = drafting([L_SHAPE[0], L_SHAPE[1], L_SHAPE[1]])
    expect(store.getState().draftPolygon?.points).toHaveLength(2)
  })

  it('ignores a point that is already a corner of the draft', () => {
    const store = drafting([L_SHAPE[0], L_SHAPE[1], L_SHAPE[0]])
    expect(store.getState().draftPolygon?.points).toHaveLength(2)
  })

  it('removes the last point, and the draft with the only point', () => {
    const store = drafting(L_SHAPE.slice(0, 2))
    store.getState().removeLastDraftPolygonPoint()
    expect(store.getState().draftPolygon?.points).toEqual([L_SHAPE[0]])
    store.getState().removeLastDraftPolygonPoint()
    expect(store.getState().draftPolygon).toBeNull()
  })

  it('does not follow the cursor before the first point', () => {
    const store = createEditorStore()
    store.getState().setTool('polygon')
    store.getState().setDraftPolygonCursor({ x: 10, y: 10 })
    expect(store.getState().draftPolygon).toBeNull()
  })

  it('becomes a room when finished', () => {
    const store = drafting(L_SHAPE)
    const id = store.getState().finishDraftPolygon('Hall')
    const state = store.getState()
    expect(state.plan.rooms[0]).toMatchObject({ id, name: 'Hall' })
    expect(xy(state.plan.rooms[0].points)).toEqual(xy(L_SHAPE))
    expect(state).toMatchObject({
      selectedRoomId: id,
      tool: 'select',
      draftPolygon: null,
    })
    expect(planSchema.safeParse(state.plan).success).toBe(true)
  })

  it('cannot be finished with fewer than three points', () => {
    const store = drafting(L_SHAPE.slice(0, 2))
    expect(store.getState().finishDraftPolygon('Hall')).toBeNull()
    expect(store.getState().plan.rooms).toEqual([])
    expect(store.getState().draftPolygon?.isInvalid).toBe(false)
  })

  it('is marked invalid instead of finishing when its walls would cross', () => {
    const bowTie = [
      L_SHAPE[0],
      { x: 4000, y: 4000 },
      L_SHAPE[1],
      { x: 0, y: 4000 },
    ]
    const store = drafting(bowTie)
    expect(store.getState().finishDraftPolygon('Hall')).toBeNull()
    expect(store.getState().plan.rooms).toEqual([])
    expect(store.getState().draftPolygon?.isInvalid).toBe(true)

    // Changing the draft clears the mark.
    store.getState().removeLastDraftPolygonPoint()
    expect(store.getState().draftPolygon?.isInvalid).toBe(false)
  })

  it('is dropped when the tool changes or the draft is cleared', () => {
    const store = drafting(L_SHAPE.slice(0, 2))
    store.getState().clearDraft()
    expect(store.getState().draftPolygon).toBeNull()

    store.getState().addDraftPolygonPoint(L_SHAPE[0])
    store.getState().setTool('select')
    expect(store.getState().draftPolygon).toBeNull()
  })
})

describe('moveRoomPoint', () => {
  it('moves one corner', () => {
    const { store, id, pointIds } = storeWithRoom()
    store.getState().moveRoomPoint(id, pointIds[2], { x: 5000.4, y: 3500 })
    expect(xy(store.getState().plan.rooms[0].points)).toEqual([
      [0, 0],
      [4000, 0],
      [5000, 3500],
      [0, 3000],
    ])
  })

  it('refuses a position that would make the walls cross', () => {
    const { store, id, pointIds } = storeWithRoom()
    const before = store.getState().plan
    store.getState().moveRoomPoint(id, pointIds[2], { x: 2000, y: -1000 })
    expect(store.getState().plan).toBe(before)
  })

  it('ignores unknown ids', () => {
    const { store, id, pointIds } = storeWithRoom()
    const before = store.getState().plan
    store.getState().moveRoomPoint(id, 'nope', { x: 1, y: 1 })
    store.getState().moveRoomPoint('nope', pointIds[0], { x: 1, y: 1 })
    expect(store.getState().plan).toBe(before)
  })
})

describe('insertRoomPoint', () => {
  it('adds a corner in the middle of the edge that starts at the given point', () => {
    const { store, id, pointIds } = storeWithRoom()
    const newId = store.getState().insertRoomPoint(id, pointIds[1])
    const { points } = store.getState().plan.rooms[0]
    expect(xy(points)).toEqual([
      [0, 0],
      [4000, 0],
      [4000, 1500],
      [4000, 3000],
      [0, 3000],
    ])
    expect(points[2].id).toBe(newId)
    expect(new Set(points.map((p) => p.id)).size).toBe(5)
  })

  it('handles the closing edge', () => {
    const { store, id, pointIds } = storeWithRoom()
    store.getState().insertRoomPoint(id, pointIds[3])
    expect(xy(store.getState().plan.rooms[0].points).at(-1)).toEqual([0, 1500])
  })

  it('returns null for unknown ids', () => {
    const { store, id } = storeWithRoom()
    expect(store.getState().insertRoomPoint(id, 'nope')).toBeNull()
    expect(store.getState().plan.rooms[0].points).toHaveLength(4)
  })
})

describe('removeRoomPoint', () => {
  it('removes a corner', () => {
    const { store, id, pointIds } = storeWithRoom()
    const added = store.getState().insertRoomPoint(id, pointIds[1])
    store.getState().removeRoomPoint(id, added ?? '')
    expect(store.getState().plan.rooms[0].points.map((p) => p.id)).toEqual(
      pointIds,
    )
  })

  it('keeps at least three corners', () => {
    const { store, id, pointIds } = storeWithRoom()
    store.getState().removeRoomPoint(id, pointIds[0])
    expect(store.getState().plan.rooms[0].points).toHaveLength(3)
    store.getState().removeRoomPoint(id, pointIds[1])
    expect(store.getState().plan.rooms[0].points).toHaveLength(3)
  })

  it('refuses a removal that would make the walls cross or the room flat', () => {
    const { store, id, pointIds } = storeWithRoom()
    const added = store.getState().insertRoomPoint(id, pointIds[0]) // (2000, 0)
    store.getState().removeRoomPoint(id, pointIds[2])
    store.getState().removeRoomPoint(id, pointIds[3])
    // Left: (0,0) (2000,0) (4000,0) is a line, so the last removal must have been refused.
    expect(store.getState().plan.rooms[0].points.length).toBeGreaterThanOrEqual(
      3,
    )
    expect(added).not.toBeNull()
    expect(planSchema.safeParse(store.getState().plan).success).toBe(true)
  })
})

describe('setRoomEdgeLength on a shaped room', () => {
  it('refuses a length that would make the walls cross', () => {
    const store = drafting(L_SHAPE)
    const id = store.getState().finishDraftPolygon('Hall') ?? ''
    const before = store.getState().plan
    // Edge 2 runs from (4000,2000) left to (2000,2000); stretching it past x = 0 crosses the left wall.
    expect(
      store
        .getState()
        .setRoomEdgeLength(id, before.rooms[0].points[2].id, 4500),
    ).toBe(false)
    expect(store.getState().plan).toBe(before)
  })
})
