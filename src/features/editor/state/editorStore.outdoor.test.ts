import { describe, expect, it } from 'vitest'
import { parsePlan, planAreas } from '#/domain'
import { createEditorStore } from './editorStore'

type Store = ReturnType<typeof createEditorStore>

function storeWithRoom() {
  const store = createEditorStore()
  store.getState().setCanvasSize({ width: 800, height: 600 })
  const roomId = store
    .getState()
    .addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 1500 }, 'Balcony')
  if (roomId === null) throw new Error('room was not added')
  return { store, roomId }
}

const room = (store: Store) => store.getState().plan.rooms[0]
const boundaries = (store: Store) =>
  room(store).points.map((point) => point.boundary ?? 'wall')

describe('outdoor rooms', () => {
  it('turns a room into a balcony: railings all round, and outdoor area', () => {
    const { store, roomId } = storeWithRoom()
    store.getState().setRoomKind(roomId, 'balcony')
    expect(room(store).kind).toBe('balcony')
    expect(boundaries(store)).toEqual([
      'railing',
      'railing',
      'railing',
      'railing',
    ])
    expect(planAreas(store.getState().plan)).toEqual({
      indoor: 0,
      outdoor: 6_000_000,
    })
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('keeps the walls of a loggia, and gives a room its walls back', () => {
    const { store, roomId } = storeWithRoom()
    store.getState().setRoomKind(roomId, 'loggia')
    expect(boundaries(store)).toEqual(['wall', 'wall', 'wall', 'wall'])
    store.getState().setRoomKind(roomId, 'terrace')
    store.getState().setRoomKind(roomId, 'room')
    expect(boundaries(store)).toEqual(['wall', 'wall', 'wall', 'wall'])
    // Walls are the default: nothing is stored for them.
    expect(room(store).points.every((point) => !('boundary' in point))).toBe(
      true,
    )
  })

  it('sets what stands on one side', () => {
    const { store, roomId } = storeWithRoom()
    const [first, second] = room(store).points
    store.getState().setRoomKind(roomId, 'balcony')
    expect(store.getState().setEdgeBoundary(roomId, first.id, 'none')).toBe(
      true,
    )
    expect(store.getState().setEdgeBoundary(roomId, second.id, 'wall')).toBe(
      true,
    )
    expect(boundaries(store)).toEqual(['none', 'wall', 'railing', 'railing'])
    expect(store.getState().setEdgeBoundary(roomId, 'missing', 'none')).toBe(
      false,
    )
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('keeps a side with a door a wall, and says why', () => {
    const { store, roomId } = storeWithRoom()
    store.getState().setTool('door')
    const door = store.getState().placeOpening({ x: 1000, y: -75 }, 0)
    expect(door).not.toBeNull()
    const [first] = room(store).points

    expect(store.getState().setEdgeBoundary(roomId, first.id, 'railing')).toBe(
      false,
    )
    expect(store.getState().notice).toBe('side-has-opening')

    // Becoming a balcony leaves that side a wall and changes the others.
    store.getState().setRoomKind(roomId, 'balcony')
    expect(boundaries(store)).toEqual(['wall', 'railing', 'railing', 'railing'])
    expect(store.getState().plan.openings).toHaveLength(1)
  })

  it('is one step to undo', () => {
    const { store, roomId } = storeWithRoom()
    store.getState().setRoomKind(roomId, 'terrace')
    store.getState().undo()
    expect(room(store).kind).toBe('room')
    expect(boundaries(store)).toEqual(['wall', 'wall', 'wall', 'wall'])
  })

  it('remembers which side the pointer is on in the panel', () => {
    const { store, roomId } = storeWithRoom()
    const [first] = room(store).points
    store.getState().highlightEdge({ roomId, pointId: first.id })
    expect(store.getState().highlightedEdge).toEqual({
      roomId,
      pointId: first.id,
    })
    store.getState().highlightEdge(null)
    expect(store.getState().highlightedEdge).toBeNull()
  })
})
