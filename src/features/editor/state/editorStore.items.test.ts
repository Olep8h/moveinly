import { describe, expect, it } from 'vitest'
import { parsePlan } from '#/domain'
import { createEditorStore } from './editorStore'

type Store = ReturnType<typeof createEditorStore>

const SOFA = {
  kind: 'sofa',
  name: 'Sofa',
  width: 2200,
  depth: 950,
  height: 850,
  color: '#fbc1b8',
}

function storeWithItem() {
  const store = createEditorStore()
  store.getState().setCanvasSize({ width: 800, height: 600 })
  const id = store.getState().addItem(SOFA)
  return { store, id }
}

function itemOf(store: Store, id: string) {
  const item = store.getState().plan.items.find((entry) => entry.id === id)
  if (!item) throw new Error('item not found')
  return item
}

describe('items', () => {
  it('adds an item in the middle of the view and selects it', () => {
    const store = createEditorStore()
    store.getState().setCanvasSize({ width: 800, height: 600 })
    store.getState().panBy(-100, 50)
    store.getState().setTool('rect')
    const id = store.getState().addItem(SOFA)

    // The view centre is 1 m right of and 0.5 m above the plan origin (10 px per 100 mm).
    expect(itemOf(store, id)).toEqual({
      id,
      ...SOFA,
      x: 1000,
      y: -500,
      rotation: 0,
      elevation: 0,
      shape: { kind: 'rect' },
    })
    expect(store.getState().selection).toEqual({ kind: 'item', id })
    expect(store.getState().tool).toBe('select')
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('adds an item where it was dropped', () => {
    const { store } = storeWithItem()
    const id = store.getState().addItem(SOFA, { x: 3210.4, y: -1500 })
    expect(itemOf(store, id)).toMatchObject({ x: 3210, y: -1500 })
  })

  it('puts the next item beside the previous one instead of on top of it', () => {
    const { store, id } = storeWithItem()
    const second = store.getState().addItem(SOFA)
    expect(itemOf(store, second).x).not.toBe(itemOf(store, id).x)
    expect(store.getState().collidingItemIds.size).toBe(0)
  })

  it('finds a free place near the middle, inside the part of the view the panels leave open', () => {
    const store = createEditorStore()
    // A wide window: the catalogue covers the left of the canvas, the side panels the right.
    store.getState().setCanvasSize({ width: 1400, height: 800 })
    const ids = Array.from({ length: 6 }, () => store.getState().addItem(SOFA))
    expect(store.getState().collidingItemIds.size).toBe(0)

    // 10 px per 100 mm, the plan origin in the middle: x from -7000 to 7000 mm.
    for (const id of ids) {
      const item = itemOf(store, id)
      expect(item.x - item.width / 2).toBeGreaterThanOrEqual(-7000 + 2720)
      expect(item.x + item.width / 2).toBeLessThanOrEqual(7000 - 2880)
      expect(Math.abs(item.y)).toBeLessThanOrEqual(4000 - 720)
    }
    // The first one is in the very middle, the next ones around it rather than in a row.
    expect(itemOf(store, ids[0])).toMatchObject({ x: 0, y: 0 })
    expect(new Set(ids.map((id) => itemOf(store, id).y)).size).toBeGreaterThan(
      1,
    )
  })

  it('moves an item', () => {
    const { store, id } = storeWithItem()
    store.getState().moveItem(id, { x: 120.4, y: -30 })
    expect(itemOf(store, id)).toMatchObject({ x: 120, y: -30 })
  })

  it('rotates an item by steps and to an exact angle', () => {
    const { store, id } = storeWithItem()
    store.getState().rotateItem(id, -90)
    expect(itemOf(store, id).rotation).toBe(270)
    store.getState().rotateItem(id, 105)
    expect(itemOf(store, id).rotation).toBe(15)
    expect(store.getState().setItemRotation(id, 400)).toBe(true)
    expect(itemOf(store, id).rotation).toBe(40)
    expect(store.getState().setItemRotation(id, Number.NaN)).toBe(false)
  })

  it('changes sizes within sane limits', () => {
    const { store, id } = storeWithItem()
    const { setItemSize } = store.getState()
    expect(setItemSize(id, { width: 1800, depth: 900 })).toBe(true)
    expect(setItemSize(id, { height: 400, elevation: 1200 })).toBe(true)
    expect(itemOf(store, id)).toMatchObject({
      width: 1800,
      depth: 900,
      height: 400,
      elevation: 1200,
    })

    expect(setItemSize(id, { width: 5 })).toBe(false)
    expect(setItemSize(id, { depth: 20_000 })).toBe(false)
    expect(setItemSize(id, { height: 10.5 })).toBe(false)
    expect(setItemSize(id, { elevation: -1 })).toBe(false)
    // Would reach above the 2.6 m ceiling.
    expect(setItemSize(id, { elevation: 2300 })).toBe(false)
    expect(itemOf(store, id)).toMatchObject({ width: 1800, elevation: 1200 })
  })

  it('sets the footprint in one go, as a resize handle does', () => {
    const { store, id } = storeWithItem()
    const { setItemFootprint } = store.getState()
    expect(
      setItemFootprint(id, { x: 100, y: -50, width: 2400, depth: 1000 }),
    ).toBe(true)
    expect(itemOf(store, id)).toMatchObject({
      x: 100,
      y: -50,
      width: 2400,
      depth: 1000,
      height: 850,
    })
    expect(setItemFootprint(id, { x: 0, y: 0, width: 2, depth: 1000 })).toBe(
      false,
    )
    expect(
      setItemFootprint(id, { x: 0.5, y: 0, width: 2000, depth: 1000 }),
    ).toBe(false)
    expect(itemOf(store, id).width).toBe(2400)
  })

  it('changes the colour to a valid one only', () => {
    const { store, id } = storeWithItem()
    expect(store.getState().setItemColor(id, '#CFE6FA')).toBe(true)
    expect(itemOf(store, id).color).toBe('#cfe6fa')
    expect(store.getState().setItemColor(id, 'blue')).toBe(false)
    expect(store.getState().setItemColor(id, '#fff')).toBe(false)
    expect(itemOf(store, id).color).toBe('#cfe6fa')
  })

  it('changes the shape: round, or a corner piece with a cut at its front', () => {
    const { store, id } = storeWithItem()
    const { setItemShape } = store.getState()
    setItemShape(id, 'ellipse')
    expect(itemOf(store, id).shape).toEqual({ kind: 'ellipse' })

    // The sofa is 2200 x 950: the cut takes about half of each, in whole centimetres.
    setItemShape(id, 'l')
    expect(itemOf(store, id).shape).toEqual({
      kind: 'l',
      cutWidth: 1100,
      cutDepth: 480,
      cutSide: 'right',
    })
    setItemShape(id, 'rect')
    expect(itemOf(store, id).shape).toEqual({ kind: 'rect' })
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('sets the cut of a corner piece, within the item', () => {
    const { store, id } = storeWithItem()
    const { setItemShape, setItemCut } = store.getState()
    expect(setItemCut(id, { cutWidth: 500 })).toBe(false)
    setItemShape(id, 'l')
    expect(setItemCut(id, { cutWidth: 1400, cutSide: 'left' })).toBe(true)
    expect(setItemCut(id, { cutDepth: 300 })).toBe(true)
    expect(itemOf(store, id).shape).toEqual({
      kind: 'l',
      cutWidth: 1400,
      cutDepth: 300,
      cutSide: 'left',
    })
    expect(setItemCut(id, { cutWidth: 2200 })).toBe(false)
    expect(setItemCut(id, { cutDepth: 0 })).toBe(false)
    expect(setItemCut(id, { cutDepth: 300.5 })).toBe(false)
    expect(itemOf(store, id).shape).toMatchObject({ cutWidth: 1400 })
  })

  it('adds an item in the shape its template gives', () => {
    const { store } = storeWithItem()
    const id = store.getState().addItem({
      ...SOFA,
      shape: { kind: 'l', cutWidth: 1300, cutDepth: 400, cutSide: 'left' },
    })
    expect(itemOf(store, id).shape).toMatchObject({
      kind: 'l',
      cutSide: 'left',
    })
  })

  it('renames an item', () => {
    const { store, id } = storeWithItem()
    store.getState().renameItem(id, '  Corner sofa  ')
    expect(itemOf(store, id).name).toBe('Corner sofa')
  })

  it('deletes the selected item', () => {
    const { store } = storeWithItem()
    store.getState().deleteSelection()
    expect(store.getState().plan.items).toEqual([])
    expect(store.getState().selection).toBeNull()
  })

  it('duplicates an item next to the original and selects the copy', () => {
    const { store, id } = storeWithItem()
    store.getState().rotateItem(id, 90)
    const copyId = store.getState().duplicateItem(id)
    if (copyId === null) throw new Error('item was not duplicated')
    const { id: _original, x: originalX, ...original } = itemOf(store, id)
    const { id: _copy, x: copyX, ...copy } = itemOf(store, copyId)
    expect(copy).toEqual(original)
    expect(copyX).not.toBe(originalX)
    expect(store.getState().selection).toEqual({ kind: 'item', id: copyId })
  })

  it('knows which items overlap a wall or each other', () => {
    const { store, id } = storeWithItem()
    expect(store.getState().collidingItemIds.size).toBe(0)

    const wallId = store
      .getState()
      .addWall({ x: 0, y: -2000 }, { x: 0, y: 2000 })
    expect([...store.getState().collidingItemIds]).toEqual([id])

    store.getState().moveItem(id, { x: 3000, y: 0 })
    expect(store.getState().collidingItemIds.size).toBe(0)

    if (wallId) store.getState().moveWall(wallId, { x: 3000, y: 0 })
    expect([...store.getState().collidingItemIds]).toEqual([id])
  })

  it('knows which items stand where a door opens, and does not put new ones there', () => {
    const store = createEditorStore()
    store.getState().setCanvasSize({ width: 800, height: 600 })
    // A room around the origin; its top wall is at y = -1500, with a door in the middle of it.
    store
      .getState()
      .addRectRoom({ x: -2000, y: -1500 }, { x: 2000, y: 1500 }, 'Room')
    store.getState().setTool('door')
    expect(store.getState().placeOpening({ x: 0, y: -1575 }, 0)).not.toBeNull()

    const chair = {
      ...SOFA,
      kind: 'chair',
      name: 'Chair',
      width: 450,
      depth: 500,
    }
    const dropped = store.getState().addItem(chair, { x: 0, y: -1200 })
    expect([...store.getState().doorBlockedItemIds]).toEqual([dropped])
    expect(store.getState().collidingItemIds.size).toBe(0)

    store.getState().moveItem(dropped, { x: 0, y: 1500 })
    expect(store.getState().doorBlockedItemIds.size).toBe(0)
  })

  it('checks an opened plan at once, before anything is changed', () => {
    const first = createEditorStore()
    first.getState().addWall({ x: 0, y: -2000 }, { x: 0, y: 2000 })
    const id = first.getState().addItem(SOFA, { x: 0, y: 0 })
    expect(first.getState().collidingItemIds.has(id)).toBe(true)

    const reopened = createEditorStore({ plan: first.getState().plan })
    expect([...reopened.getState().collidingItemIds]).toEqual([id])
    expect(reopened.getState().canUndo).toBe(false)
  })
})
