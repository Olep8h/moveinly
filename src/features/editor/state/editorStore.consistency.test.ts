// Cases found by the M4 review: openings and items staying consistent while rooms and walls change.
import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  openingHostLine,
  parsePlan,
  pointOnHost,
  repairPlan,
} from '#/domain'
import { createEditorStore } from './editorStore'

type Store = ReturnType<typeof createEditorStore>

function roomStore(a = { x: 0, y: 0 }, b = { x: 4000, y: 3000 }) {
  const store = createEditorStore()
  store.getState().setCanvasSize({ width: 800, height: 600 })
  const roomId = store.getState().addRectRoom(a, b, 'Room')
  if (roomId === null) throw new Error('room was not added')
  return { store, roomId }
}

function place(store: Store, tool: 'door' | 'window', x: number, y: number) {
  store.getState().setTool(tool)
  const id = store.getState().placeOpening({ x, y }, 0)
  if (id === null) throw new Error('opening was not placed')
  return id
}

function openingOf(store: Store, id: string) {
  const opening = store.getState().plan.openings.find((o) => o.id === id)
  if (!opening) throw new Error('opening not found')
  return opening
}

/** Where the near side of an opening is on the plan. */
function nearSideOf(store: Store, id: string) {
  const { plan } = store.getState()
  const opening = openingOf(store, id)
  const line = openingHostLine(plan, opening.host)
  if (!line) throw new Error('no host line')
  const point = pointOnHost(line, opening.offset, 0)
  // Computed from a unit direction: clear of floating point dust.
  return { x: Math.round(point.x), y: Math.round(point.y) }
}

const pointIds = (store: Store, room = 0) =>
  store.getState().plan.rooms[room].points.map((point) => point.id)

describe('openings in a wall shared by two rooms', () => {
  it('cannot be put on top of each other', () => {
    const { store } = roomStore()
    // A second room one wall thickness to the right: both rooms have an edge in the band x 4000..4150.
    store.getState().addRectRoom({ x: 4150, y: 0 }, { x: 8000, y: 5000 }, 'B')
    const door = place(store, 'door', 4075, 1500)
    expect(openingOf(store, door).host).toMatchObject({
      pointId: pointIds(store, 0)[1],
    })

    // A window on the second room's edge of the same wall, further down, then dragged up onto the door.
    store.getState().select(null)
    store.getState().setTool('window')
    // Its own edge is hit first only from its side of the band; either way the spot must be free.
    const window = store.getState().placeOpening({ x: 4075, y: 4200 }, 0)
    if (window === null) throw new Error('window was not placed')
    const before = nearSideOf(store, window)
    store.getState().dragOpening(window, { x: 4075, y: 1500 }, 600, 100)
    expect(nearSideOf(store, window)).toEqual(before)

    store.getState().setTool('window')
    expect(store.getState().placeOpening({ x: 4075, y: 1600 }, 0)).toBeNull()
  })
})

describe('openings keep their place on the plan when a wall changes', () => {
  it('stays put when the start of its room edge moves along the wall', () => {
    const { store, roomId } = roomStore()
    // The bottom edge runs right to left, from (4000, 3000): the window spans x 400..1600.
    const window = place(store, 'window', 1000, 3075)
    expect(nearSideOf(store, window)).toEqual({ x: 1600, y: 3000 })

    expect(
      store.getState().setRoomEdgeLength(roomId, pointIds(store)[0], 5000),
    ).toBe(true)
    expect(nearSideOf(store, window)).toEqual({ x: 1600, y: 3000 })

    store.getState().moveRoomPoint(roomId, pointIds(store)[2], {
      x: 5500,
      y: 3000,
    })
    expect(nearSideOf(store, window)).toEqual({ x: 1600, y: 3000 })
  })

  it('stays put when the start of its free wall is dragged', () => {
    const store = createEditorStore()
    const wallId = store.getState().addWall({ x: 0, y: 0 }, { x: 3000, y: 0 })
    if (wallId === null) throw new Error('wall was not added')
    const door = place(store, 'door', 2500, 0)
    store.getState().moveWallEnd(wallId, 'a', { x: -1000, y: 0 })
    expect(nearSideOf(store, door)).toEqual({ x: 2100, y: 0 })
    // Pulling the start past the door stops at the door.
    store.getState().moveWallEnd(wallId, 'a', { x: 2500, y: 0 })
    expect(store.getState().plan.walls[0].a).toEqual({ x: -1000, y: 0 })
  })
})

describe('room corners and openings', () => {
  it('keeps a window when a corner is added to a diagonal wall and removed again', () => {
    const store = createEditorStore()
    for (const point of [
      { x: 0, y: 0 },
      { x: 4001, y: 3003 },
      { x: 0, y: 6000 },
    ])
      store.getState().addDraftPolygonPoint(point)
    const roomId = store.getState().finishDraftPolygon('Room')
    if (roomId === null) throw new Error('room was not added')
    const [first] = pointIds(store)
    store.getState().setTool('window')
    const window = store.getState().placeOpening({ x: 3200, y: 2400 }, 300)
    if (window === null) throw new Error('window was not placed')
    const before = openingOf(store, window).offset

    const added = store.getState().insertRoomPoint(roomId, first)
    if (added === null) throw new Error('corner was not added')
    expect(openingOf(store, window).host).toMatchObject({ pointId: added })
    store.getState().removeRoomPoint(roomId, added)

    expect(openingOf(store, window).host).toMatchObject({ pointId: first })
    expect(
      Math.abs(openingOf(store, window).offset - before),
    ).toBeLessThanOrEqual(1)
  })

  it('refuses to remove a real corner whose wall has a door, and says why', () => {
    const { store, roomId } = roomStore()
    const door = place(store, 'door', 1000, -75)
    store.getState().removeRoomPoint(roomId, pointIds(store)[0])
    expect(pointIds(store)).toHaveLength(4)
    expect(openingOf(store, door)).toBeDefined()
    expect(store.getState().notice).toBe('corner-has-opening')
  })

  it('says why a corner cannot be added in the middle of a window', () => {
    const { store, roomId } = roomStore()
    place(store, 'window', 2000, -75)
    expect(
      store.getState().insertRoomPoint(roomId, pointIds(store)[0]),
    ).toBeNull()
    expect(store.getState().notice).toBe('opening-in-the-way')
    // The next change to the plan clears the notice.
    store.getState().moveRoom(roomId, { x: 100, y: 0 })
    expect(store.getState().notice).toBeNull()
  })

  it('keeps the wall thickness of an edge on both halves when a corner is added', () => {
    const { store, roomId } = roomStore()
    const [first] = pointIds(store)
    store.setState((state) => ({
      plan: {
        ...state.plan,
        rooms: state.plan.rooms.map((room) => ({
          ...room,
          points: room.points.map((point) =>
            point.id === first ? { ...point, wallThickness: 300 } : point,
          ),
        })),
      },
    }))
    store.getState().insertRoomPoint(roomId, first)
    expect(
      store
        .getState()
        .plan.rooms[0].points.slice(0, 2)
        .map((point) => point.wallThickness),
    ).toEqual([300, 300])
  })

  it('does not let a corner be dragged so far that the room turns inside out', () => {
    const store = createEditorStore()
    for (const point of [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 2000, y: 3000 },
    ])
      store.getState().addDraftPolygonPoint(point)
    const roomId = store.getState().finishDraftPolygon('Room')
    if (roomId === null) throw new Error('room was not added')
    store.getState().moveRoomPoint(roomId, pointIds(store)[2], {
      x: 2000,
      y: -3000,
    })
    expect(store.getState().plan.rooms[0].points[2]).toMatchObject({ y: 3000 })
  })
})

describe('placing an opening from the keyboard', () => {
  it('finds the nearest free place on the wall when the spot is taken', () => {
    const { store } = roomStore()
    const centre = { x: 2000, y: 1500 }
    store.getState().setTool('door')
    const first = store.getState().placeOpening(centre, Infinity, true)
    store.getState().setTool('door')
    const second = store.getState().placeOpening(centre, Infinity, true)
    if (first === null || second === null) throw new Error('not placed')
    const a = openingOf(store, first)
    const b = openingOf(store, second)
    expect(b.host).toEqual(a.host)
    expect(
      b.offset >= a.offset + a.width || b.offset + b.width <= a.offset,
    ).toBe(true)
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('says so when the wall has no room', () => {
    const store = createEditorStore()
    store.getState().addWall({ x: 0, y: 0 }, { x: 500, y: 0 })
    store.getState().setTool('door')
    expect(
      store.getState().placeOpening({ x: 250, y: 0 }, Infinity, true),
    ).toBeNull()
    expect(store.getState().notice).toBe('no-room-for-opening')
  })
})

describe('selection', () => {
  it('cycles through everything on the plan, in both directions', () => {
    const { store, roomId } = roomStore()
    const wallId = store
      .getState()
      .addWall({ x: 0, y: 5000 }, { x: 900, y: 5000 })
    const door = place(store, 'door', 1000, -75)
    const order = [
      { kind: 'room', id: roomId },
      { kind: 'wall', id: wallId },
      { kind: 'opening', id: door },
    ]

    store.getState().select(null)
    store.getState().selectNext(1)
    expect(store.getState().selection).toEqual(order[0])
    store.getState().selectNext(1)
    store.getState().selectNext(1)
    expect(store.getState().selection).toEqual(order[2])
    store.getState().selectNext(1)
    expect(store.getState().selection).toEqual(order[0])
    store.getState().selectNext(-1)
    expect(store.getState().selection).toEqual(order[2])
  })

  it('leaves a drawing tool when something is selected from a list', () => {
    const { store, roomId } = roomStore()
    store.getState().setTool('wall')
    store.getState().setDraftWall({ a: { x: 0, y: 0 }, b: { x: 500, y: 0 } })
    store.getState().select({ kind: 'room', id: roomId })
    expect(store.getState().tool).toBe('select')
    expect(store.getState().draftWall).toBeNull()
  })
})

describe('whatever the editor does, the plan stays a valid document', () => {
  const L_SOFA = {
    ...createItem({
      kind: 'sofa',
      name: 'Corner sofa',
      x: 0,
      y: 0,
      width: 2400,
      depth: 1600,
      height: 800,
      color: '#fbc1b8',
    }),
    shape: {
      kind: 'l' as const,
      cutWidth: 1500,
      cutDepth: 800,
      cutSide: 'right' as const,
    },
  }
  const withSofa = () =>
    createEditorStore({ plan: { ...createEmptyPlan(), items: [L_SOFA] } })

  it('shrinks the cut of an L-shaped item together with the item, in whole centimetres', () => {
    const store = withSofa()
    const { setItemSize, setItemFootprint } = store.getState()
    const shapeOf = () => store.getState().plan.items[0].shape
    // 2400 x 1600 with a 1500 x 800 cut: half the width keeps the same proportions.
    expect(setItemSize(L_SOFA.id, { width: 1200 })).toBe(true)
    expect(shapeOf()).toMatchObject({ cutWidth: 750, cutDepth: 800 })
    expect(setItemSize(L_SOFA.id, { width: 1150 })).toBe(true)
    expect(shapeOf()).toMatchObject({ cutWidth: 720 })
    expect(
      setItemFootprint(L_SOFA.id, { x: 0, y: 0, width: 1150, depth: 400 }),
    ).toBe(true)
    expect(shapeOf()).toMatchObject({ cutDepth: 200 })
    // Down to the smallest size there is still something left on both sides of the cut.
    expect(setItemSize(L_SOFA.id, { width: 10, depth: 10 })).toBe(true)
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('gives the cut back when a resize drag returns to where it began', () => {
    const store = withSofa()
    const { setItemFootprint } = store.getState()
    // A drag reports every position against the item it started from.
    for (const width of [2000, 900, 300, 1100, 2400])
      setItemFootprint(L_SOFA.id, { x: 0, y: 0, width, depth: 1600 }, L_SOFA)
    expect(store.getState().plan.items[0].shape).toEqual(L_SOFA.shape)
  })

  it('does not let things be moved off the edge of what a plan can hold', () => {
    const { store, roomId } = roomStore()
    const before = store.getState().plan
    store.getState().moveRoom(roomId, { x: 20_000_000, y: 0 })
    expect(store.getState().plan).toBe(before)
    const itemId = store.getState().addItem({
      kind: 'chair',
      name: 'Chair',
      width: 450,
      depth: 500,
      height: 850,
      color: '#e0cdbf',
    })
    store.getState().moveItem(itemId, { x: 0, y: -20_000_000 })
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('never makes a plan that would lose something on being opened again', () => {
    const { store, roomId } = roomStore()
    const door = place(store, 'door', 4075, 1500)
    const other = store
      .getState()
      .addRectRoom({ x: 6000, y: 0 }, { x: 9000, y: 3000 }, 'B')
    if (other === null) throw new Error('room was not added')
    place(store, 'window', 5925, 1500)
    // Push the second room against the first: their openings now sit in one wall.
    store.getState().moveRoom(other, { x: -1850, y: 0 })
    expect(openingOf(store, door)).toBeDefined()
    expect(roomId).toBeDefined()
    expect(repairPlan(store.getState().plan).removed).toBe(0)
  })

  it('ignores moves and turns by something that is not a number', () => {
    const { store, roomId } = roomStore()
    const wallId = store
      .getState()
      .addWall({ x: 0, y: 9000 }, { x: 900, y: 9000 })
    const itemId = store.getState().addItem({
      kind: 'chair',
      name: 'Chair',
      width: 450,
      depth: 500,
      height: 850,
      color: '#e0cdbf',
    })
    const before = store.getState().plan
    const nan = { x: Number.NaN, y: 0 }
    store.getState().moveItem(itemId, nan)
    store.getState().rotateItem(itemId, Number.NaN)
    store.getState().moveRoom(roomId, { x: 0, y: Infinity })
    if (wallId) store.getState().moveWall(wallId, nan)
    store.getState().moveRoomPoint(roomId, pointIds(store)[0], nan)
    expect(store.getState().plan).toBe(before)
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('keeps an open edge open on both halves when a corner is added to it', () => {
    const { store, roomId } = roomStore()
    const [first] = pointIds(store)
    store.setState((state) => ({
      plan: {
        ...state.plan,
        rooms: state.plan.rooms.map((room) => ({
          ...room,
          points: room.points.map((point) =>
            point.id === first
              ? { ...point, boundary: 'none' as const }
              : point,
          ),
        })),
      },
    }))
    store.getState().insertRoomPoint(roomId, first)
    expect(
      store
        .getState()
        .plan.rooms[0].points.slice(0, 3)
        .map((point) => point.boundary),
    ).toEqual(['none', 'none', undefined])
  })
})
