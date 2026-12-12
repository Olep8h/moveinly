import { describe, expect, it } from 'vitest'
import { mmToPx } from '#/domain'
import { createEditorStore } from '../state/editorStore'
import { finishGesture } from './gestureEnd'
import { continueGesture } from './gestureMove'
import { startGesture } from './gestureStart'
import type { Point } from '#/domain'

const TABLE = {
  kind: 'table',
  name: 'Table',
  width: 1000,
  depth: 600,
  height: 450,
  color: '#e0cdbf',
}

/** A 4 x 3 m room with a table in its middle; nothing selected. */
function setup() {
  const store = createEditorStore()
  const get = () => store.getState()
  get().setCanvasSize({ width: 800, height: 600 })
  const roomId = get().addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room')
  const tableId = get().addItem(TABLE, { x: 2000, y: 1500 })
  get().select(null)
  if (roomId === null) throw new Error('no room')
  return { get, roomId, tableId }
}

/** A press at a plan point on a phone, moved by `drag` screen pixels, then lifted. */
function press(
  get: ReturnType<typeof setup>['get'],
  at: Point,
  drag: Point = { x: 0, y: 0 },
) {
  const start = mmToPx(at, get().viewport)
  const end = { x: start.x + drag.x, y: start.y + drag.y }
  const { gesture } = startGesture(get(), {
    canvasPoint: start,
    isPan: false,
    altKey: false,
    isPhone: true,
  })
  const moved =
    drag.x === 0 && drag.y === 0
      ? gesture
      : continueGesture(get(), gesture, {
          previous: start,
          current: end,
          altKey: false,
        })
  finishGesture(
    get(),
    moved,
    { canvasPoint: end, altKey: false, timeStamp: 0 },
    null,
  )
}

describe('a press on a phone', () => {
  it('selects a piece with a tap and does not move it', () => {
    const { get, tableId } = setup()
    press(get, { x: 2000, y: 1500 })
    expect(get().selection).toEqual({ kind: 'item', id: tableId })
    expect(get().plan.items[0]).toMatchObject({ x: 2000, y: 1500 })
  })

  it('pans, and selects nothing, when a piece not selected is dragged', () => {
    const { get } = setup()
    const before = get().viewport
    press(get, { x: 2000, y: 1500 }, { x: 40, y: 0 })
    expect(get().selection).toBeNull()
    expect(get().plan.items[0]).toMatchObject({ x: 2000, y: 1500 })
    expect(get().viewport.offsetX).toBe(before.offsetX + 40)
  })

  it('moves a piece once it is selected', () => {
    const { get, tableId } = setup()
    get().select({ kind: 'item', id: tableId })
    press(get, { x: 2000, y: 1500 }, { x: 40, y: 0 })
    expect(get().plan.items[0].x).toBeGreaterThan(2000)
  })

  it('does not move a locked piece', () => {
    const { get, tableId } = setup()
    get().select({ kind: 'item', id: tableId })
    get().setLocked({ kind: 'item', id: tableId }, true)
    press(get, { x: 2000, y: 1500 }, { x: 40, y: 0 })
    expect(get().plan.items[0]).toMatchObject({ x: 2000, y: 1500 })
  })

  it('selects a room with a tap, and never moves it or its walls', () => {
    const { get, roomId } = setup()
    press(get, { x: 300, y: 300 })
    expect(get().selection).toEqual({ kind: 'room', id: roomId })
    const points = get().plan.rooms[0].points
    press(get, { x: 300, y: 300 }, { x: 40, y: 40 })
    press(get, { x: 0, y: 1000 }, { x: 40, y: 0 })
    expect(get().plan.rooms[0].points).toEqual(points)
  })

  it('clears the selection with a tap on nothing', () => {
    const { get, tableId } = setup()
    get().select({ kind: 'item', id: tableId })
    press(get, { x: 9000, y: 9000 })
    expect(get().selection).toBeNull()
  })
})
