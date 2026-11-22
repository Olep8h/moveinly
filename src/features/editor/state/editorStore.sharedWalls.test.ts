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

  it('stays a partition when it plainly stops short, and divides the room when asked', () => {
    const store = createEditorStore()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 6000, y: 4000 }, 'Room 1')
    const wall = store
      .getState()
      .addWall({ x: 2000, y: 0 }, { x: 2000, y: 3000 }, 'Room 2')
    if (wall === null) throw new Error('wall was not added')
    // A metre short: a partition, with nothing said about it.
    expect(store.getState().plan.rooms).toHaveLength(1)
    expect(store.getState().notice).toBeNull()
    expect(store.getState().divideStateOf(wall)).toBe('extend')
    // What happens by itself does not stretch a wall that far.
    expect(store.getState().divideIfAcross(wall, 'Room 2')).toBe(false)
    expect(store.getState().plan.rooms).toHaveLength(1)

    // Asked for: the wall is carried to the room's wall and the room is divided.
    expect(store.getState().splitRoomAtWall(wall, 'Room 2')).toBe(true)
    expect(store.getState().plan.rooms).toHaveLength(2)
    expect(store.getState().plan.walls).toEqual([])
    store.getState().undo()
    // The wall is as it was drawn.
    expect(store.getState().plan.walls[0]).toMatchObject({
      a: { x: 2000, y: 0 },
      b: { x: 2000, y: 3000 },
    })
  })

  it("divides the room when the ends of the wall were drawn into the room's own walls", () => {
    const store = createEditorStore()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 6000, y: 4000 }, 'Room 1')
    // Started on the outer edge of the top wall (150 mm thick), let go in the middle of the bottom one.
    store
      .getState()
      .addWall({ x: 2000, y: -150 }, { x: 2000, y: 4070 }, 'Room 2')
    expect(store.getState().plan.rooms).toHaveLength(2)
    expect(store.getState().notice).toBe('room-divided')
    // One undo: the room is whole and the wall is there as it was drawn.
    store.getState().undo()
    expect(store.getState().plan.rooms).toHaveLength(1)
    expect(store.getState().plan.walls[0]).toMatchObject({
      a: { x: 2000, y: -150 },
      b: { x: 2000, y: 4070 },
    })
  })

  it('leaves a gap the user left, however small, and never assumes with snapping off', () => {
    const store = createEditorStore()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 6000, y: 4000 }, 'Room 1')
    // Ten centimetres short of the bottom wall: a partition, with a note.
    const wall = store
      .getState()
      .addWall({ x: 2000, y: 0 }, { x: 2000, y: 3900 }, 'Room 2')
    expect(store.getState().plan.rooms).toHaveLength(1)
    expect(store.getState().notice).toBe('wall-stops-short')
    // Reshaping it does not divide the room either, as long as the gap is there.
    expect(store.getState().divideIfAcross(wall ?? '', 'Room 2')).toBe(false)
    // Drawn into the room's wall with snapping off: the ends are where they were put.
    store
      .getState()
      .addWall({ x: 4000, y: -100 }, { x: 4000, y: 4000 }, 'Room 2', true)
    expect(store.getState().plan.rooms).toHaveLength(1)
  })

  it('makes dividing a step of its own when a held key made the wall reach', () => {
    const store = createEditorStore()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 6000, y: 4000 }, 'Room 1')
    const wall = store
      .getState()
      .addWall({ x: 2000, y: 0 }, { x: 2000, y: 3000 }, 'Room 2')
    if (wall === null) throw new Error('wall was not added')
    // Enter in the length field: the key is still down while both things happen.
    store.getState().beginHistoryGroup()
    store.getState().setWallLength(wall, 4000)
    expect(store.getState().divideIfAcross(wall, 'Room 2')).toBe(true)
    store.getState().endHistoryGroup()
    expect(store.getState().plan.rooms).toHaveLength(2)
    store.getState().undo()
    // The wall at its new length, as a partition.
    expect(store.getState().plan.rooms).toHaveLength(1)
    expect(store.getState().plan.walls[0].b).toEqual({ x: 2000, y: 4000 })
    store.getState().undo()
    expect(store.getState().plan.walls[0].b).toEqual({ x: 2000, y: 3000 })
  })

  it('says so when a wall comes close but does not divide the room', () => {
    const store = createEditorStore()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 6000, y: 4000 }, 'Room 1')
    store.getState().addWall({ x: 2000, y: 0 }, { x: 2000, y: 3600 }, 'Room 2')
    expect(store.getState().plan.rooms).toHaveLength(1)
    expect(store.getState().notice).toBe('wall-stops-short')
  })

  it('divides the room when a wall is reshaped to reach from wall to wall', () => {
    const store = createEditorStore()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 6000, y: 4000 }, 'Room 1')
    const wall = store
      .getState()
      .addWall({ x: 2000, y: 0 }, { x: 2000, y: 3000 }, 'Room 2')
    if (wall === null) throw new Error('wall was not added')
    store.getState().moveWallEnd(wall, 'b', { x: 2000, y: 4000 })
    // Moving an end never divides a room on its own: the drag may not be over.
    expect(store.getState().plan.rooms).toHaveLength(1)
    expect(store.getState().divideStateOf(wall)).toBe('ready')
    // The drag is over (see WallOverlay): now it does.
    expect(store.getState().divideIfAcross(wall, 'Room 2')).toBe(true)
    expect(store.getState().plan.rooms).toHaveLength(2)
  })

  it('knows a wall that can divide nothing', () => {
    const store = createEditorStore()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 6000, y: 4000 }, 'Room 1')
    const outside = store
      .getState()
      .addWall({ x: 8000, y: 0 }, { x: 8000, y: 3000 })
    const sliver = store
      .getState()
      .addWall({ x: 100, y: 500 }, { x: 100, y: 3500 })
    expect(store.getState().divideStateOf(outside ?? '')).toBe('not-in-room')
    expect(store.getState().divideStateOf(sliver ?? '')).toBe('blocked')
    expect(store.getState().splitRoomAtWall(sliver ?? '', 'Room 2')).toBe(false)
    expect(store.getState().divideStateOf('no-wall')).toBe('not-in-room')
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
