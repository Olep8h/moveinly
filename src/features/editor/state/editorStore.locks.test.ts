import { describe, expect, it } from 'vitest'
import { parsePlan } from '#/domain'
import { createEditorStore } from './editorStore'

const SOFA = {
  kind: 'sofa',
  name: 'Sofa',
  width: 2200,
  depth: 950,
  height: 850,
  color: '#fbc1b8',
}

function setup() {
  const store = createEditorStore()
  const get = () => store.getState()
  get().setCanvasSize({ width: 800, height: 600 })
  const room = get().addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room 1')
  const sofa = get().addItem(SOFA, { x: 2000, y: 1500 })
  if (room === null) throw new Error('no room')
  const item = () => {
    const found = get().plan.items.find((entry) => entry.id === sofa)
    if (!found) throw new Error('no item')
    return found
  }
  return { get, room, sofa, item }
}

describe('locks in the editor', () => {
  it('a locked item cannot be moved, resized, turned or deleted, and says why', () => {
    const { get, sofa, item } = setup()
    get().setLocked({ kind: 'item', id: sofa }, true)
    const before = get().plan
    get().moveItem(sofa, { x: 500, y: 0 })
    expect(get().notice).toBe('locked')
    get().rotateItem(sofa, 90)
    get().setItemSize(sofa, { width: 1000 })
    get().deleteItem(sofa)
    get().select({ kind: 'item', id: sofa })
    get().deleteSelection()
    expect(get().plan).toBe(before)
    expect(item()).toMatchObject({
      x: 2000,
      width: 2200,
      rotation: 0,
      locked: true,
    })
    // Its name and colour are not its place: they can change.
    get().renameItem(sofa, 'Couch')
    expect(item().name).toBe('Couch')
    expect(() => parsePlan(get().plan)).not.toThrow()
  })

  it('unlocks again, and undo takes a lock back like any other step', () => {
    const { get, sofa, item } = setup()
    get().select({ kind: 'item', id: sofa })
    expect(get().toggleSelectionLock()).toBe(true)
    expect(item().locked).toBe(true)
    get().undo()
    expect(item()).not.toHaveProperty('locked')
    get().redo()
    get().toggleSelectionLock()
    expect(item()).not.toHaveProperty('locked')
    get().moveItem(sofa, { x: 500, y: 0 })
    expect(item().x).toBe(2500)
    get().select(null)
    expect(get().toggleSelectionLock()).toBe(false)
  })

  it('undo and redo still work across a locked thing', () => {
    const { get, sofa, item } = setup()
    get().moveItem(sofa, { x: 500, y: 0 })
    get().setLocked({ kind: 'item', id: sofa }, true)
    get().undo()
    get().undo()
    expect(item()).toMatchObject({ x: 2000 })
    get().redo()
    get().redo()
    expect(item()).toMatchObject({ x: 2500, locked: true })
  })

  it('with the structure locked the walls stay, and the furniture is free', () => {
    const { get, room, sofa, item } = setup()
    const wall = get().addWall({ x: 6000, y: 0 }, { x: 6000, y: 2000 })
    get().setStructureLocked(true)
    const points = get().plan.rooms[0].points
    get().moveRoom(room, { x: 100, y: 0 })
    get().moveRoomEdge(room, points[0].id, { x: 0, y: -200 })
    get().moveWall(wall ?? '', { x: 100, y: 0 })
    get().select({ kind: 'room', id: room })
    get().deleteSelection()
    expect(get().plan.rooms[0].points).toBe(points)
    expect(get().plan.walls[0].a.x).toBe(6000)
    expect(get().notice).toBe('locked')
    get().moveItem(sofa, { x: 300, y: 0 })
    expect(item().x).toBe(2300)
    // New things can still be added.
    get().addItem(SOFA, { x: 5000, y: 5000 })
    expect(get().plan.items).toHaveLength(2)
    get().setStructureLocked(false)
    get().moveRoom(room, { x: 100, y: 0 })
    expect(get().plan.rooms[0].points[0].x).toBe(100)
  })

  it('switches the lock of the whole structure, and says when there is nothing to lock', () => {
    const { get } = setup()
    expect(get().toggleStructureLock()).toBe(true)
    expect(get().plan.rooms[0].locked).toBe(true)
    expect(get().toggleStructureLock()).toBe(true)
    expect(get().plan.rooms[0]).not.toHaveProperty('locked')
    const empty = createEditorStore()
    expect(empty.getState().toggleStructureLock()).toBe(false)
  })

  it('a wall two rooms share cannot be moved while one of the rooms is locked', () => {
    const { get, room } = setup()
    const neighbour = get().addRectRoom(
      { x: 4150, y: 0 },
      { x: 8150, y: 3000 },
      'Room 2',
    )
    get().setLocked({ kind: 'room', id: room }, true)
    const other = get().plan.rooms.find((entry) => entry.id === neighbour)
    // The left wall of the second room is the other face of the first room's right wall.
    const left = other?.points.at(-1)
    get().moveRoomEdge(neighbour ?? '', left?.id ?? '', { x: 200, y: 0 })
    expect(get().notice).toBe('locked')
    expect(get().plan.rooms.find((entry) => entry.id === neighbour)).toBe(other)
  })
})
