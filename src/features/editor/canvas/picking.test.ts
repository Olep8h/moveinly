import { describe, expect, it } from 'vitest'
import { createEditorStore } from '../state/editorStore'
import {
  movableOf,
  pickAllAt,
  pickAt,
  pickBelow,
  roomEdgeAt,
  wallCursor,
} from './picking'

const RUG = {
  kind: 'rug',
  name: 'Rug',
  width: 2000,
  depth: 1400,
  height: 20,
  color: '#e0cdbf',
}
const TABLE = {
  kind: 'table',
  name: 'Table',
  width: 1000,
  depth: 600,
  height: 450,
  color: '#e0cdbf',
}

/** A 4 x 3 m room at the origin with a rug and, on it, a table, both centred on (2000, 1500). */
function setup() {
  const store = createEditorStore()
  const get = () => store.getState()
  get().setCanvasSize({ width: 800, height: 600 })
  const roomId = get().addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room')
  const rugId = get().addItem(RUG, { x: 2000, y: 1500 })
  const tableId = get().addItem(TABLE, { x: 2000, y: 1500 })
  if (roomId === null) throw new Error('no room')
  return { get, roomId, rugId, tableId }
}

describe('picking on the plan', () => {
  it('lists what is under a point from the top down', () => {
    const { get, roomId, rugId, tableId } = setup()
    expect(pickAllAt(get(), { x: 2000, y: 1500 })).toEqual([
      { kind: 'item', id: tableId },
      { kind: 'item', id: rugId },
      { kind: 'room', id: roomId },
    ])
    expect(pickAt(get(), { x: 2000, y: 1500 })).toEqual({
      kind: 'item',
      id: tableId,
    })
    // Off the table, still on the rug.
    expect(pickAt(get(), { x: 1100, y: 1500 })).toEqual({
      kind: 'item',
      id: rugId,
    })
    expect(pickAt(get(), { x: 300, y: 300 })).toEqual({
      kind: 'room',
      id: roomId,
    })
    expect(pickAt(get(), { x: 9000, y: 9000 })).toBeNull()
  })

  it('steps down through what is covered, and round again', () => {
    const { get, roomId, rugId, tableId } = setup()
    const at = { x: 2000, y: 1500 }
    const table = { kind: 'item', id: tableId } as const
    const rug = { kind: 'item', id: rugId } as const
    const room = { kind: 'room', id: roomId } as const
    expect(pickBelow(get(), at, table)).toEqual(rug)
    expect(pickBelow(get(), at, rug)).toEqual(room)
    expect(pickBelow(get(), at, room)).toEqual(table)
    // Nothing was selected: the thing on top.
    expect(pickBelow(get(), at, null)).toEqual(table)
    expect(pickBelow(get(), { x: 9000, y: 9000 }, table)).toBeNull()
  })

  it('tells a wall of a room from its floor', () => {
    const { get, roomId } = setup()
    // The top wall lies above y = 0, as thick as the plan says.
    const onWall = roomEdgeAt(get(), roomId, { x: 2000, y: -70 })
    expect(onWall?.pointId).toBe(get().plan.rooms[0].points[0].id)
    expect(roomEdgeAt(get(), roomId, { x: 2000, y: 1500 })).toBeNull()
    expect(roomEdgeAt(get(), 'no-room', { x: 2000, y: -70 })).toBeNull()
  })

  it('takes hold of a wall a few pixels inside the room too, and shows which way it moves', () => {
    const { get, roomId } = setup()
    const [topLeft, topRight] = get().plan.rooms[0].points
    // 10 px per 100 mm: 40 mm inside the room is 4 px from the inner face of the top wall.
    expect(roomEdgeAt(get(), roomId, { x: 2000, y: 40 })).toMatchObject({
      pointId: topLeft.id,
      cursor: 'ns-resize',
    })
    // A step further in is the floor.
    expect(roomEdgeAt(get(), roomId, { x: 2000, y: 80 })).toBeNull()
    // The right wall runs down the screen: it moves left and right.
    expect(roomEdgeAt(get(), roomId, { x: 4070, y: 1500 })).toMatchObject({
      pointId: topRight.id,
      cursor: 'ew-resize',
    })
  })

  it('leaves a small room a floor to be taken hold of', () => {
    const { get } = setup()
    // 0.9 x 1.2 m, seen from far away: 9 x 12 px, less than the grab margin on every side.
    const small = get().addRectRoom(
      { x: 8000, y: 0 },
      { x: 8900, y: 1200 },
      'WC',
    )
    get().zoomBy(0.1)
    expect(get().viewport.scale).toBeCloseTo(0.01)
    expect(roomEdgeAt(get(), small ?? '', { x: 8450, y: 600 })).toBeNull()
    expect(roomEdgeAt(get(), small ?? '', { x: 8450, y: 100 })).not.toBeNull()
  })

  it('picks the cursor by the direction of the wall', () => {
    expect(wallCursor({ x: 1, y: 0 })).toBe('ns-resize')
    expect(wallCursor({ x: -1, y: 0 })).toBe('ns-resize')
    expect(wallCursor({ x: 0, y: 1 })).toBe('ew-resize')
    // A wall going down and to the right moves along the other diagonal.
    expect(wallCursor({ x: 1, y: 1 })).toBe('nesw-resize')
    expect(wallCursor({ x: 1, y: -1 })).toBe('nwse-resize')
    expect(wallCursor({ x: 10, y: 1 })).toBe('ns-resize')
  })

  it('knows how to move what is selected, and that a door is not moved this way', () => {
    const { get, roomId, tableId } = setup()
    const table = movableOf(get(), { kind: 'item', id: tableId })
    table?.move({ x: 100, y: 0 })
    expect(get().plan.items.find((item) => item.id === tableId)?.x).toBe(2100)
    const room = movableOf(get(), { kind: 'room', id: roomId })
    expect(room?.points).toHaveLength(4)
    expect(movableOf(get(), { kind: 'opening', id: 'any' })).toBeNull()
    expect(movableOf(get(), { kind: 'item', id: 'gone' })).toBeNull()
  })
})
