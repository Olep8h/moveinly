import { describe, expect, it } from 'vitest'
import { mergeableNeighbours, parsePlan, polygonArea } from '#/domain'
import { createEditorStore } from './editorStore'

/** Two rooms one wall apart: A is 4 x 3 m at the origin, B is 3 x 3 m to its right. */
function storeWithTwoRooms() {
  const store = createEditorStore()
  const a = store
    .getState()
    .addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'A')
  const b = store
    .getState()
    .addRectRoom({ x: 4150, y: 0 }, { x: 7150, y: 3000 }, 'B')
  if (a === null || b === null) throw new Error('rooms were not added')
  return { store, a, b }
}

const roomOf = (store: ReturnType<typeof createEditorStore>, id: string) => {
  const room = store.getState().plan.rooms.find((entry) => entry.id === id)
  if (!room) throw new Error('room not found')
  return room
}

describe('moving a wall of a room', () => {
  it('moves the wall two rooms share, and the door in it', () => {
    const { store, a, b } = storeWithTwoRooms()
    store.getState().setTool('door')
    // In A's right wall, centred 1.5 m down.
    const door = store.getState().placeOpening({ x: 4075, y: 1500 }, 0)
    const edge = roomOf(store, a).points[1].id
    store.getState().moveRoomEdge(a, edge, { x: 500, y: 30 })
    expect(roomOf(store, a).points[1]).toMatchObject({ x: 4500, y: 0 })
    expect(roomOf(store, b).points[0]).toMatchObject({ x: 4650, y: 0 })
    expect(
      store.getState().plan.openings.find((o) => o.id === door),
    ).toMatchObject({ offset: 1100 })
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
    store.getState().undo()
    expect(roomOf(store, a).points[1].x).toBe(4000)
    expect(roomOf(store, b).points[0].x).toBe(4150)
  })

  it('refuses a move that leaves no room for a door, or no room at all', () => {
    const { store, a, b } = storeWithTwoRooms()
    store.getState().setTool('door')
    // A door in B's top wall, 1.2 m wide after resizing.
    const door = store.getState().placeOpening({ x: 5000, y: -75 }, 0)
    if (door === null) throw new Error('door was not placed')
    const edge = roomOf(store, a).points[1].id
    const before = store.getState().plan
    // B would be 300 mm wide: too narrow for its door.
    store.getState().moveRoomEdge(a, edge, { x: 2700, y: 0 })
    expect(store.getState().plan).toBe(before)
    store.getState().moveRoomEdge(a, edge, { x: 9000, y: 0 })
    expect(store.getState().plan).toBe(before)
    expect(roomOf(store, b).points).toHaveLength(4)
  })
})

describe('a wall across a room', () => {
  it('divides the room in two, as a step of its own', () => {
    const store = createEditorStore()
    const room = store
      .getState()
      .addRectRoom({ x: 0, y: 0 }, { x: 6000, y: 4000 }, 'Room 1')
    const wall = store
      .getState()
      .addWall({ x: 2000, y: 0 }, { x: 2000, y: 4000 }, 'Room 2')
    const state = store.getState()
    expect(wall).not.toBeNull()
    expect(state.plan.walls).toEqual([])
    expect(state.plan.rooms.map((entry) => entry.name)).toEqual([
      'Room 1',
      'Room 2',
    ])
    expect(state.plan.rooms[0].id).toBe(room)
    expect(state.roomsCreated).toBe(2)
    expect(state.notice).toBe('room-divided')
    expect(state.selection).toEqual({
      kind: 'room',
      id: state.plan.rooms[1].id,
    })
    expect(() => parsePlan(state.plan)).not.toThrow()

    // One undo: the room is whole again and the wall is a partition in it.
    store.getState().undo()
    expect(store.getState().plan.rooms).toHaveLength(1)
    expect(store.getState().plan.walls).toHaveLength(1)
    store.getState().undo()
    expect(store.getState().plan.walls).toEqual([])
  })

  it('stays a partition when it stops short, and can divide the room later', () => {
    const store = createEditorStore()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 6000, y: 4000 }, 'Room 1')
    const wall = store
      .getState()
      .addWall({ x: 2000, y: 0 }, { x: 2000, y: 3000 }, 'Room 2')
    if (wall === null) throw new Error('wall was not added')
    expect(store.getState().plan.rooms).toHaveLength(1)
    expect(store.getState().canSplitRoomAt(wall)).toBe(false)
    expect(store.getState().splitRoomAtWall(wall, 'Room 2')).toBe(false)

    store.getState().moveWallEnd(wall, 'b', { x: 2000, y: 4000 })
    // Dragging an end never divides a room on its own: the drag may not be over.
    expect(store.getState().plan.rooms).toHaveLength(1)
    expect(store.getState().canSplitRoomAt(wall)).toBe(true)
    expect(store.getState().splitRoomAtWall(wall, 'Room 2')).toBe(true)
    expect(store.getState().plan.rooms).toHaveLength(2)
  })
})

describe('joining two rooms', () => {
  it('takes away the wall between them', () => {
    const { store, a, b } = storeWithTwoRooms()
    const [candidate] = mergeableNeighbours(store.getState().plan, a)
    expect(candidate.roomId).toBe(b)
    expect(store.getState().mergeRooms(a, candidate.pointId, b)).toBe(true)
    const { plan, selection } = store.getState()
    expect(plan.rooms).toHaveLength(1)
    expect(plan.rooms[0].name).toBe('A')
    expect(polygonArea(plan.rooms[0].points)).toBe(7150 * 3000)
    expect(selection).toEqual({ kind: 'room', id: a })
    store.getState().undo()
    expect(store.getState().plan.rooms).toHaveLength(2)
    expect(store.getState().mergeRooms(a, 'missing', b)).toBe(false)
  })
})
