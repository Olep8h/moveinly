// Cases found by the review of locks and alignment (2026-11-22).
import { describe, expect, it } from 'vitest'
import { isLocked, isStructureLocked, mmToPx } from '#/domain'
import { continueGesture } from '../canvas/gestureMove'
import { startGesture } from '../canvas/gestureStart'
import { createEditorStore } from './editorStore'

const SOFA = {
  kind: 'sofa',
  name: 'Sofa',
  width: 2000,
  depth: 900,
  height: 800,
  color: '#fbc1b8',
}
const LAMP = {
  kind: 'table_lamp',
  name: 'Lamp',
  width: 300,
  depth: 300,
  height: 400,
  color: '#ffffff',
}
const TABLE = {
  kind: 'table',
  name: 'Table',
  width: 1200,
  depth: 800,
  height: 750,
  color: '#ffffff',
}
const FRIDGE = {
  kind: 'fridge',
  name: 'Fridge',
  width: 600,
  depth: 600,
  height: 1800,
  color: '#ffffff',
}
const UNIT = {
  kind: 'cabinet',
  name: 'Unit',
  width: 600,
  depth: 580,
  height: 850,
  color: '#ffffff',
}

function setup() {
  const store = createEditorStore()
  const get = () => store.getState()
  get().setCanvasSize({ width: 800, height: 600 })
  const a = get().addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'A')
  if (a === null) throw new Error('no room')
  const item = (id: string) => {
    const found = get().plan.items.find((entry) => entry.id === id)
    if (!found) throw new Error('no item')
    return found
  }
  return { get, a, item }
}

describe('a locked thing that stands on another', () => {
  function lampOnTable() {
    const context = setup()
    const table = context.get().addItem(TABLE, { x: 2000, y: 1500 })
    const lamp = context.get().addItem(LAMP, { x: 2400, y: 1500 })
    expect(context.item(lamp).standsOn).toBe(table)
    context.get().setLocked({ kind: 'item', id: lamp }, true)
    return { ...context, table, lamp }
  }

  it('does not freeze the furniture when its table is made too small under it', () => {
    const { get, item, table, lamp } = lampOnTable()
    const sofa = get().addItem(SOFA, { x: 1500, y: 2500 })
    // A resize by its handle: steps of a drag, then the end of the drag.
    const reference = item(table)
    get().setItemFootprint(
      table,
      { x: 1700, y: 1500, width: 600, depth: 800 },
      reference,
    )
    get().settleItems()
    // The lamp stays where it is on the plan and comes down to the floor.
    expect(item(lamp)).toMatchObject({
      x: 2400,
      y: 1500,
      elevation: 0,
      locked: true,
    })
    expect(item(lamp).standsOn).toBeUndefined()
    // Everything else goes on as before.
    get().moveItem(sofa, { x: 100, y: 0 })
    expect(item(sofa).x).toBe(1600)
    get().renameItem(sofa, 'Couch')
    expect(item(sofa).name).toBe('Couch')
    const more = get().addItem(SOFA, { x: 3000, y: 500 })
    expect(get().plan.items.some((entry) => entry.id === more)).toBe(true)
    get().deleteItem(sofa)
    expect(get().plan.items.some((entry) => entry.id === sofa)).toBe(false)
  })

  it('stays where it is when its table is moved, turned or deleted', () => {
    const { get, item, table, lamp } = lampOnTable()
    get().moveItem(table, { x: 100, y: 0 })
    expect(item(table).x).toBe(2100)
    expect(item(lamp)).toMatchObject({ x: 2400, y: 1500, standsOn: table })
    get().rotateItem(table, 90)
    expect(item(table).rotation).toBe(90)
    expect(item(lamp)).toMatchObject({ x: 2400, y: 1500 })
    get().deleteItem(table)
    expect(get().plan.items.some((entry) => entry.id === table)).toBe(false)
    expect(item(lamp)).toMatchObject({ x: 2400, y: 1500, elevation: 0 })
  })

  it('follows the height of its table, and cannot be raised by hand', () => {
    const { get, item, table, lamp } = lampOnTable()
    expect(get().setItemSize(table, { height: 700 })).toBe(true)
    expect(item(lamp).elevation).toBe(700)
    expect(get().setItemSize(lamp, { elevation: 300 })).toBe(false)
    expect(get().notice).toBe('locked')
    expect(item(lamp)).toMatchObject({ elevation: 700, standsOn: table })
  })
})

describe('doors and windows of locked rooms', () => {
  it('a door in the wall two rooms share is held by a lock on either room', () => {
    const { get, a } = setup()
    const b = get().addRectRoom({ x: 4150, y: 0 }, { x: 8150, y: 3000 }, 'B')
    get().setTool('door')
    const door = get().placeOpening({ x: 4140, y: 1500 }, 100)
    if (door === null || b === null) throw new Error('no door')
    const host = get().plan.openings[0].host
    const hostRoom = host.kind === 'roomEdge' ? host.roomId : ''
    // The lock goes on the room that is not the door's host.
    get().setLocked({ kind: 'room', id: hostRoom === a ? b : a }, true)
    expect(isLocked(get().plan, { kind: 'opening', id: door })).toBe(true)
    const before = get().plan.openings[0]
    get().nudgeOpening(door, 300)
    get().deleteOpening(door)
    expect(get().plan.openings[0]).toBe(before)
    expect(get().notice).toBe('locked')
  })

  it('no door can be put into a locked wall, by placing or by dragging', () => {
    const { get } = setup()
    const b = get().addRectRoom({ x: 6000, y: 0 }, { x: 9000, y: 3000 }, 'B')
    get().setTool('door')
    const door = get().placeOpening({ x: 4000, y: 1500 }, 50)
    if (door === null || b === null) throw new Error('no door')
    get().setLocked({ kind: 'room', id: b }, true)
    const host = get().plan.openings[0].host
    get().dragOpening(door, { x: 6000, y: 1500 }, 400, 300)
    expect(get().plan.openings[0].host).toEqual(host)
    get().setTool('door')
    expect(get().placeOpening({ x: 7500, y: 0 }, 100)).toBeNull()
    expect(get().plan.openings).toHaveLength(1)
    expect(get().notice).toBe('locked')
  })

  it('with the building locked nothing is added to its walls', () => {
    const { get } = setup()
    get().setStructureLocked(true)
    get().setTool('door')
    expect(get().placeOpening({ x: 2000, y: 0 }, 100)).toBeNull()
    expect(get().plan.openings).toHaveLength(0)
    expect(isStructureLocked(get().plan)).toBe(true)
  })

  it('a locked door keeps its room in place', () => {
    const { get, a } = setup()
    get().setTool('door')
    const door = get().placeOpening({ x: 2000, y: 0 }, 100)
    if (door === null) throw new Error('no door')
    get().setLocked({ kind: 'opening', id: door }, true)
    const points = get().plan.rooms[0].points
    get().moveRoom(a, { x: 1000, y: 0 })
    get().moveRoomEdge(a, points[0].id, { x: 0, y: -500 })
    expect(get().plan.rooms[0].points).toBe(points)
    expect(get().notice).toBe('locked')
    // A wall of the room that the door is not in can still move.
    get().moveRoomEdge(a, points[2].id, { x: 0, y: 500 })
    expect(get().plan.rooms[0].points[2].y).toBe(3500)
  })
})

describe('an edit that is refused says so', () => {
  it('dividing a locked room, and joining rooms one of which is locked', () => {
    const { get, a } = setup()
    const b = get().addRectRoom({ x: 4150, y: 0 }, { x: 8150, y: 3000 }, 'B')
    get().setLocked({ kind: 'room', id: a }, true)
    const wall = get().addWall(
      { x: 2000, y: 0 },
      { x: 2000, y: 3000 },
      'Room 3',
    )
    expect(get().plan.rooms).toHaveLength(2)
    expect(get().notice).toBe('locked')
    expect(get().splitRoomAtWall(wall ?? '', 'Room 3')).toBe(false)
    expect(get().notice).toBe('locked')
    const right = get().plan.rooms[0].points[1]
    expect(get().mergeRooms(a, right.id, b ?? '')).toBe(false)
    expect(get().plan.rooms).toHaveLength(2)
  })

  it('sizes of a locked item', () => {
    const { get, item } = setup()
    const sofa = get().addItem(SOFA, { x: 1500, y: 1000 })
    get().setLocked({ kind: 'item', id: sofa }, true)
    expect(get().setItemSize(sofa, { width: 1000 })).toBe(false)
    expect(
      get().setItemFootprint(sofa, {
        x: 1500,
        y: 1000,
        width: 1000,
        depth: 900,
      }),
    ).toBe(false)
    expect(item(sofa).width).toBe(2000)
  })

  it('a copy of a locked item is free', () => {
    const { get, item } = setup()
    const sofa = get().addItem(SOFA, { x: 1200, y: 1000 })
    get().setLocked({ kind: 'item', id: sofa }, true)
    const copy = get().duplicateItem(sofa)
    if (copy === null) throw new Error('no copy')
    expect(item(copy)).not.toHaveProperty('locked')
    const { x } = item(copy)
    get().moveItem(copy, { x: 0, y: 500 })
    expect(item(copy)).toMatchObject({ x, y: 1500 })
  })
})

describe('placing by the walls', () => {
  it('an item that stands a little into a wall is put against its inner face', () => {
    const { get, item } = setup()
    // The left side is 50 mm inside the left wall.
    const sofa = get().addItem(SOFA, { x: 950, y: 1500 })
    get().alignItem(sofa, { kind: 'flush', side: 'left' })
    expect(item(sofa).x).toBe(1000)
    get().moveItem(sofa, { x: -50, y: 0 })
    get().alignItem(sofa, { kind: 'centre', axis: 'x' })
    expect(item(sofa).x).toBe(2000)
  })

  it('a dragged item that catches a wall is not pulled off it by the middle of a neighbour', () => {
    const { get, item } = setup()
    // A 580 deep unit against the top wall; a 600 deep fridge is dragged up beside it.
    get().addItem(UNIT, { x: 3000, y: 290 })
    const fridge = get().addItem(FRIDGE, { x: 1000, y: 1000 })
    const viewport = get().viewport
    let previous = mmToPx({ x: 1000, y: 1000 }, viewport)
    let { gesture } = startGesture(get(), {
      canvasPoint: previous,
      isPan: false,
      altKey: false,
    })
    for (const y of [800, 600, 400, 330, 310, 302]) {
      const current = mmToPx({ x: 1000, y }, viewport)
      gesture = continueGesture(get(), gesture, {
        previous,
        current,
        altKey: false,
      })
      previous = current
    }
    // Flush: its top side on the wall's face, its middle 10 mm off the unit's.
    expect(item(fridge).y).toBe(300)
  })
})
