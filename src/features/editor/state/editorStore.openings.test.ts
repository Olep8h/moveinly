import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createOpening,
  createRectRoom,
  openingHostLine,
  parsePlan,
} from '#/domain'
import { createEditorStore } from './editorStore'

type Store = ReturnType<typeof createEditorStore>

/** A 4 x 3 m room with its corner at the origin. Its top wall occupies y from -150 to 0. */
function storeWithRoom() {
  const store = createEditorStore()
  const roomId = store
    .getState()
    .addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room')
  if (roomId === null) throw new Error('room was not added')
  return { store, roomId }
}

/** Places a door with its centre 1 m along the top wall: it spans 600 to 1400. */
function storeWithDoor() {
  const { store, roomId } = storeWithRoom()
  store.getState().setTool('door')
  const id = store.getState().placeOpening({ x: 1000, y: -75 }, 0)
  if (id === null) throw new Error('door was not placed')
  return { store, roomId, id }
}

function openingOf(store: Store, id: string) {
  const opening = store.getState().plan.openings.find((o) => o.id === id)
  if (!opening) throw new Error('opening not found')
  return opening
}

function pointIds(store: Store) {
  return store.getState().plan.rooms[0].points.map((point) => point.id)
}

describe('placing openings', () => {
  it('places a door centred on the pointer, selects it and returns to Select', () => {
    const { store, roomId, id } = storeWithDoor()
    const state = store.getState()
    expect(openingOf(store, id)).toMatchObject({
      type: 'door',
      host: { kind: 'roomEdge', roomId, pointId: pointIds(store)[0] },
      offset: 600,
      width: 800,
      swing: 'right',
    })
    expect(state.selection).toEqual({ kind: 'opening', id })
    expect(state.tool).toBe('select')
    expect(() => parsePlan(state.plan)).not.toThrow()
  })

  it('places a window with the Window tool', () => {
    const { store } = storeWithRoom()
    store.getState().setTool('window')
    const id = store.getState().placeOpening({ x: 2000, y: 3075 }, 0)
    expect(id).not.toBeNull()
    expect(store.getState().plan.openings[0]).toMatchObject({
      type: 'window',
      width: 1200,
      sillHeight: 900,
    })
  })

  it('keeps a door inside the wall when placed near a corner', () => {
    const { store } = storeWithRoom()
    store.getState().setTool('door')
    const id = store.getState().placeOpening({ x: 100, y: -75 }, 0)
    expect(id && openingOf(store, id).offset).toBe(0)
  })

  it('places nothing away from walls, on a wall that is too short, or over another opening', () => {
    const { store, id } = storeWithDoor()
    store.getState().setTool('door')
    expect(store.getState().placeOpening({ x: 2000, y: 1500 }, 50)).toBeNull()
    expect(store.getState().placeOpening({ x: 1200, y: -75 }, 0)).toBeNull()
    expect(store.getState().plan.openings.map((o) => o.id)).toEqual([id])

    const short = store
      .getState()
      .addWall({ x: 0, y: 5000 }, { x: 500, y: 5000 })
    expect(short).not.toBeNull()
    store.getState().setTool('door')
    expect(store.getState().placeOpening({ x: 250, y: 5000 }, 0)).toBeNull()
  })

  it('previews where the opening would go while the pointer hovers', () => {
    const { store } = storeWithDoor()
    store.getState().setTool('window')
    store.getState().hoverOpening({ x: 3000, y: -75 }, 0)
    expect(store.getState().draftOpening).toMatchObject({
      type: 'window',
      offset: 2400,
      width: 1200,
      isFree: true,
    })

    // Over the door that is already there.
    store.getState().hoverOpening({ x: 1500, y: -75 }, 0)
    expect(store.getState().draftOpening?.isFree).toBe(false)

    store.getState().hoverOpening({ x: 2000, y: 1500 }, 0)
    expect(store.getState().draftOpening).toBeNull()
  })

  it('drops the preview when the tool changes', () => {
    const { store } = storeWithRoom()
    store.getState().setTool('door')
    store.getState().hoverOpening({ x: 3000, y: -75 }, 0)
    store.getState().setTool('select')
    expect(store.getState().draftOpening).toBeNull()
  })
})

describe('editing openings', () => {
  it('drags an opening along its wall', () => {
    const { store, id } = storeWithDoor()
    // Grabbed 300 mm from its near side and dragged to x = 2300.
    store.getState().dragOpening(id, { x: 2300, y: 400 }, 300, 100)
    expect(openingOf(store, id).offset).toBe(2000)
  })

  it('drags an opening onto another wall', () => {
    const { store, id } = storeWithDoor()
    store.getState().dragOpening(id, { x: 4075, y: 1500 }, 400, 100)
    expect(openingOf(store, id)).toMatchObject({
      host: { pointId: pointIds(store)[1] },
      offset: 1100,
      // Still opening into the room.
      swing: 'right',
    })
  })

  it('does not drag an opening over another one', () => {
    const { store, id } = storeWithDoor()
    store.getState().setTool('window')
    store.getState().placeOpening({ x: 3000, y: -75 }, 0)
    store.getState().dragOpening(id, { x: 2500, y: -75 }, 400, 100)
    expect(openingOf(store, id).offset).toBe(600)
  })

  it('nudges an opening along its wall, stopping at the corner', () => {
    const { store, id } = storeWithDoor()
    store.getState().nudgeOpening(id, 100)
    expect(openingOf(store, id).offset).toBe(700)
    store.getState().nudgeOpening(id, -5000)
    expect(openingOf(store, id).offset).toBe(0)
  })

  it('sets the offset typed by the user when it fits', () => {
    const { store, id } = storeWithDoor()
    expect(store.getState().setOpeningOffset(id, 3200)).toBe(true)
    expect(store.getState().setOpeningOffset(id, 3201)).toBe(false)
    expect(store.getState().setOpeningOffset(id, -1)).toBe(false)
    expect(openingOf(store, id).offset).toBe(3200)
  })

  it('changes the width, moving the opening back when it would stick out', () => {
    const { store, id } = storeWithDoor()
    store.getState().setOpeningOffset(id, 3200)
    expect(store.getState().setOpeningSize(id, { width: 900 })).toBe(true)
    expect(openingOf(store, id)).toMatchObject({ offset: 3100, width: 900 })
  })

  it('refuses sizes that do not fit the wall or the room height', () => {
    const { store, id } = storeWithDoor()
    const { setOpeningSize } = store.getState()
    expect(setOpeningSize(id, { width: 4500 })).toBe(false)
    expect(setOpeningSize(id, { width: 100 })).toBe(false)
    expect(setOpeningSize(id, { height: 2700 })).toBe(false)
    expect(setOpeningSize(id, { sillHeight: 700 })).toBe(false)
    expect(setOpeningSize(id, { width: 900.5 })).toBe(false)
    expect(openingOf(store, id)).toMatchObject({
      width: 800,
      height: 2000,
      sillHeight: 0,
    })
    expect(setOpeningSize(id, { height: 2100, sillHeight: 100 })).toBe(true)
  })

  it('flips the hinge and the swing side of a door', () => {
    const { store, id } = storeWithDoor()
    store.getState().flipDoor(id, 'hinge')
    store.getState().flipDoor(id, 'swing')
    expect(openingOf(store, id)).toMatchObject({ hinge: 'end', swing: 'left' })
  })

  it('deletes the selected opening', () => {
    const { store } = storeWithDoor()
    store.getState().deleteSelection()
    expect(store.getState().plan.openings).toEqual([])
    expect(store.getState().selection).toBeNull()
  })
})

describe('openings follow their walls', () => {
  it('moves with the room', () => {
    const { store, roomId, id } = storeWithDoor()
    store.getState().moveRoom(roomId, { x: 500, y: 0 })
    expect(openingOf(store, id).offset).toBe(600)
  })

  it('is pulled back when its wall gets shorter', () => {
    const { store, roomId, id } = storeWithDoor()
    store.getState().setOpeningOffset(id, 3200)
    expect(
      store.getState().setRoomEdgeLength(roomId, pointIds(store)[0], 3000),
    ).toBe(true)
    expect(openingOf(store, id).offset).toBe(2200)
  })

  it('stops a wall from getting shorter than its opening', () => {
    const { store, roomId, id } = storeWithDoor()
    const [first] = pointIds(store)
    expect(store.getState().setRoomEdgeLength(roomId, first, 500)).toBe(false)
    store.getState().moveRoomPoint(roomId, pointIds(store)[1], { x: 600, y: 0 })
    expect(store.getState().plan.rooms[0].points[1]).toMatchObject({ x: 4000 })
    expect(openingOf(store, id).offset).toBe(600)
  })

  it('stays on its half when a corner is added to the wall', () => {
    const { store, roomId, id } = storeWithDoor()
    store.getState().setOpeningOffset(id, 2500)
    const added = store.getState().insertRoomPoint(roomId, pointIds(store)[0])
    expect(added).not.toBeNull()
    // The new corner is at 2000: the door is now 500 from it, on the new edge.
    expect(openingOf(store, id)).toMatchObject({
      host: { pointId: added },
      offset: 500,
    })
  })

  it('does not add a corner in the middle of an opening', () => {
    const { store, roomId, id } = storeWithDoor()
    store.getState().setOpeningOffset(id, 1800)
    expect(
      store.getState().insertRoomPoint(roomId, pointIds(store)[0]),
    ).toBeNull()
    expect(pointIds(store)).toHaveLength(4)
  })

  it('goes back to the joined wall when a corner on a straight wall is removed', () => {
    const { store, roomId, id } = storeWithDoor()
    store.getState().setOpeningOffset(id, 2500)
    const added = store.getState().insertRoomPoint(roomId, pointIds(store)[0])
    if (added === null) throw new Error('corner was not added')
    store.getState().removeRoomPoint(roomId, added)
    expect(openingOf(store, id)).toMatchObject({
      host: { pointId: pointIds(store)[0] },
      offset: 2500,
    })
  })

  it('stops the end of a free wall from cutting into an opening', () => {
    const store = createEditorStore()
    const wallId = store.getState().addWall({ x: 0, y: 0 }, { x: 2000, y: 0 })
    if (wallId === null) throw new Error('wall was not added')
    store.getState().setTool('door')
    const id = store.getState().placeOpening({ x: 1000, y: 0 }, 0)
    if (id === null) throw new Error('door was not placed')

    expect(store.getState().setWallLength(wallId, 700)).toBe(false)
    store.getState().moveWallEnd(wallId, 'b', { x: 600, y: 0 })
    expect(store.getState().plan.walls[0].b).toEqual({ x: 2000, y: 0 })

    expect(store.getState().setWallLength(wallId, 1200)).toBe(true)
    expect(openingOf(store, id).offset).toBe(400)

    store.getState().deleteWall(wallId)
    expect(store.getState().plan.openings).toEqual([])
    expect(store.getState().selection).toBeNull()
  })
})

describe('duplicating an opening', () => {
  it('puts a copy beside it on the same wall and selects the copy', () => {
    const { store, id } = storeWithDoor()
    store.getState().flipDoor(id, 'hinge')
    const copyId = store.getState().duplicateOpening(id)
    if (copyId === null) throw new Error('door was not duplicated')
    // The door spans 600..1400: the copy starts a hand's width further along.
    expect(openingOf(store, copyId)).toMatchObject({
      type: 'door',
      host: openingOf(store, id).host,
      offset: 1500,
      width: 800,
      hinge: 'end',
    })
    expect(copyId).not.toBe(id)
    expect(store.getState().selection).toEqual({ kind: 'opening', id: copyId })
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('goes to the other side, or wherever the wall has room', () => {
    const { store, id } = storeWithDoor()
    store.getState().setOpeningOffset(id, 3200)
    const before = store.getState().duplicateOpening(id)
    expect(before && openingOf(store, before).offset).toBe(2300)
    // Both sides of the first door are taken now: the nearest free place is used.
    const third = store.getState().duplicateOpening(before ?? '')
    expect(third && openingOf(store, third).offset).toBe(1400)
  })

  it('says so when the wall is full', () => {
    const { store, id } = storeWithDoor()
    expect(store.getState().setOpeningSize(id, { width: 3000 })).toBe(true)
    expect(store.getState().duplicateOpening(id)).toBeNull()
    expect(store.getState().plan.openings).toHaveLength(1)
    expect(store.getState().notice).toBe('no-room-for-copy')
    expect(store.getState().duplicateOpening('missing')).toBeNull()
  })
})

describe('resizing an opening by its ends', () => {
  it('moves one end and keeps the other where it is', () => {
    const { store, id } = storeWithDoor()
    store.getState().resizeOpening(id, 'end', 1600)
    expect(openingOf(store, id)).toMatchObject({ offset: 600, width: 1000 })
    store.getState().resizeOpening(id, 'start', 400.4)
    expect(openingOf(store, id)).toMatchObject({ offset: 400, width: 1200 })
  })

  it('stops at the ends of the wall and at the smallest and largest width', () => {
    const { store, id } = storeWithDoor()
    store.getState().resizeOpening(id, 'start', -500)
    expect(openingOf(store, id)).toMatchObject({ offset: 0, width: 1400 })
    store.getState().resizeOpening(id, 'end', 9000)
    expect(openingOf(store, id)).toMatchObject({ offset: 0, width: 4000 })
    // Pulled past the other end: as narrow as an opening can be, the other end unmoved.
    store.getState().resizeOpening(id, 'end', -100)
    expect(openingOf(store, id)).toMatchObject({ offset: 0, width: 300 })
    store.getState().resizeOpening(id, 'start', 5000)
    expect(openingOf(store, id)).toMatchObject({ offset: 0, width: 300 })
  })

  it('stops at the next opening in the wall', () => {
    const { store, id } = storeWithDoor()
    store.getState().setTool('window')
    // A window from 2400 to 3600.
    store.getState().placeOpening({ x: 3000, y: -75 }, 0)
    store.getState().resizeOpening(id, 'end', 2900)
    expect(openingOf(store, id)).toMatchObject({ offset: 600, width: 1800 })
  })
})

describe('openings beside each other (review of the first round)', () => {
  /** A free wall of a given length along X, with an opening of a given span in it. */
  function wallWithOpening(length: number, from: number, width: number) {
    const store = createEditorStore()
    const wallId = store.getState().addWall({ x: 0, y: 0 }, { x: length, y: 0 })
    if (wallId === null) throw new Error('wall was not added')
    store.getState().setTool('door')
    const id = store.getState().placeOpening({ x: length / 2, y: 0 }, 0)
    if (id === null) throw new Error('door was not placed')
    expect(store.getState().setOpeningSize(id, { width }, from)).toBe(true)
    return { store, id }
  }

  it('finds room for a copy that only fits right against the original', () => {
    const { store, id } = wallWithOpening(1650, 0, 800)
    const copy = store.getState().duplicateOpening(id)
    expect(copy && openingOf(store, copy).offset).toBe(800)
  })

  it('finds a gap that is not a round distance away', () => {
    const { store, id } = wallWithOpening(835, 30, 400)
    const copy = store.getState().duplicateOpening(id)
    // Right against the original: the only place there is.
    expect(copy && openingOf(store, copy).offset).toBe(430)
  })

  it('stops a dragged end at the opening of the room on the other side of the wall', () => {
    const a = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
    const b = createRectRoom({ x: 0, y: -3150, width: 4000, depth: 3000 })
    const base = { ...createEmptyPlan(), rooms: [a, b] }
    // Both in the wall the rooms share. A's top edge runs left to right: its door is at
    // x 400..1200. B's bottom edge runs right to left: its window is at x 2300..2900.
    const aTop = {
      kind: 'roomEdge' as const,
      roomId: a.id,
      pointId: a.points[0].id,
    }
    const bBottom = {
      kind: 'roomEdge' as const,
      roomId: b.id,
      pointId: b.points[2].id,
    }
    const lineOf = (host: typeof aTop) => {
      const line = openingHostLine(base, host)
      if (!line) throw new Error('no host line')
      return line
    }
    const door = createOpening('door', aTop, 400, lineOf(aTop))
    const other = {
      ...createOpening('window', bBottom, 1100, lineOf(bBottom)),
      width: 600,
    }
    const store = createEditorStore({
      plan: { ...base, openings: [door, other] },
    })
    store.getState().resizeOpening(door.id, 'end', 2700)
    expect(openingOf(store, door.id)).toMatchObject({
      offset: 400,
      width: 1900,
    })
    // And a copy of the window does not land on the door.
    const copy = store.getState().duplicateOpening(other.id)
    expect(copy).not.toBeNull()
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
    const spans = store
      .getState()
      .plan.openings.map((opening) => {
        const line = openingHostLine(store.getState().plan, opening.host)
        if (!line) throw new Error('no host line')
        const xs = [opening.offset, opening.offset + opening.width].map(
          (along) => line.start.x + line.direction.x * along,
        )
        return [Math.min(...xs), Math.max(...xs)]
      })
      .sort((p, q) => p[0] - q[0])
    spans.slice(1).forEach((span, index) => {
      expect(span[0]).toBeGreaterThanOrEqual(spans[index][1])
    })
  })

  it('ignores a position that is not a number', () => {
    const { store, id } = storeWithDoor()
    store.getState().resizeOpening(id, 'end', Number.NaN)
    expect(openingOf(store, id)).toMatchObject({ offset: 600, width: 800 })
  })
})
