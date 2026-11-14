import { describe, expect, it } from 'vitest'
import { parsePlan } from '#/domain'
import { createEditorStore } from './editorStore'
import type { ItemTemplate } from './editorStore'

type Store = ReturnType<typeof createEditorStore>

const TABLE: ItemTemplate = {
  kind: 'table',
  name: 'Table',
  width: 1600,
  depth: 900,
  height: 750,
  color: '#fde8b0',
  clearanceUnder: 700,
}
const CHAIR: ItemTemplate = {
  kind: 'chair',
  name: 'Chair',
  width: 450,
  depth: 500,
  height: 900,
  color: '#fde8b0',
  seatHeight: 460,
}
const LAMP: ItemTemplate = {
  kind: 'lamp',
  name: 'Lamp',
  width: 300,
  depth: 300,
  height: 400,
  color: '#fde8b0',
}

const itemOf = (store: Store, id: string) => {
  const item = store.getState().plan.items.find((entry) => entry.id === id)
  if (!item) throw new Error('item not found')
  return item
}

/** A 4 x 3 m room with a door in its top wall, spanning 600..1400. */
function storeWithDoor() {
  const store = createEditorStore()
  store.getState().addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room')
  store.getState().setTool('door')
  const id = store.getState().placeOpening({ x: 1000, y: -75 }, 0)
  if (id === null) throw new Error('door was not placed')
  const openingOf = () => {
    const opening = store.getState().plan.openings.find((o) => o.id === id)
    if (!opening) throw new Error('opening not found')
    return opening
  }
  return { store, id, openingOf }
}

describe('kinds of doors', () => {
  it('makes a door slide, go into the wall, or be a plain passage, and back', () => {
    const { store, id, openingOf } = storeWithDoor()
    store.getState().flipDoor(id, 'hinge')
    store.getState().setDoorKind(id, 'sliding')
    expect(openingOf()).toMatchObject({
      type: 'door',
      operation: 'sliding',
      hinge: 'end',
    })
    store.getState().setDoorKind(id, 'pocket')
    expect(openingOf()).toMatchObject({ operation: 'pocket', hinge: 'end' })

    store.getState().setDoorKind(id, 'passage')
    expect(openingOf()).toMatchObject({
      type: 'passage',
      offset: 600,
      width: 800,
      height: 2000,
    })
    expect(openingOf()).not.toHaveProperty('hinge')
    expect(() => parsePlan(store.getState().plan)).not.toThrow()

    store.getState().setDoorKind(id, 'swing')
    expect(openingOf()).toMatchObject({
      type: 'door',
      operation: 'swing',
      hinge: 'start',
      // Into the room again.
      swing: 'right',
    })
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('leaves windows alone', () => {
    const { store } = storeWithDoor()
    store.getState().setTool('window')
    const window = store.getState().placeOpening({ x: 3000, y: -75 }, 0)
    store.getState().setDoorKind(window ?? '', 'passage')
    expect(store.getState().plan.openings[1].type).toBe('window')
  })

  it('tells which sliding doors have nowhere to slide to', () => {
    const { store, id } = storeWithDoor()
    expect(store.getState().isDoorLeafBlocked(id)).toBe(false)
    store.getState().setDoorKind(id, 'sliding')
    // Slides to the start side: 600 mm of wall for an 800 mm leaf.
    expect(store.getState().isDoorLeafBlocked(id)).toBe(true)
    store.getState().flipDoor(id, 'hinge')
    expect(store.getState().isDoorLeafBlocked(id)).toBe(false)
  })
})

describe('furniture that stacks', () => {
  it('takes the room under a table and the seat of a chair from the catalogue entry', () => {
    const store = createEditorStore()
    const table = store.getState().addItem(TABLE, { x: 0, y: 0 })
    const chair = store.getState().addItem(CHAIR, { x: 0, y: 300 })
    expect(itemOf(store, table).clearanceUnder).toBe(700)
    expect(itemOf(store, chair).seatHeight).toBe(460)
    expect(store.getState().collidingItemIds.size).toBe(0)
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('stands an item on what is under it, and back on the floor', () => {
    const store = createEditorStore()
    store.getState().addItem(TABLE, { x: 0, y: 0 })
    const lamp = store.getState().addItem(LAMP, { x: 200, y: 0 })
    // It was put down at the same place as the table: so far it stands under it.
    expect(itemOf(store, lamp).elevation).toBe(0)
    expect(store.getState().standItemOn(lamp)).toBe(true)
    expect(itemOf(store, lamp).elevation).toBe(750)
    expect(store.getState().collidingItemIds.size).toBe(0)
    // Nothing under it over there.
    store.getState().moveItem(lamp, { x: 5000, y: 0 })
    expect(store.getState().standItemOn(lamp)).toBe(false)
    expect(store.getState().setItemSize(lamp, { elevation: 0 })).toBe(true)
  })

  it('sets the room under an item, within its height', () => {
    const store = createEditorStore()
    const table = store.getState().addItem(TABLE, { x: 0, y: 0 })
    const { setItemStacking } = store.getState()
    expect(setItemStacking(table, { clearanceUnder: 600 })).toBe(true)
    expect(itemOf(store, table).clearanceUnder).toBe(600)
    expect(setItemStacking(table, { clearanceUnder: 750 })).toBe(false)
    expect(setItemStacking(table, { clearanceUnder: -1 })).toBe(false)
    expect(setItemStacking(table, { clearanceUnder: 0 })).toBe(true)
    expect(itemOf(store, table)).not.toHaveProperty('clearanceUnder')
    // A lower table keeps less room under it than it is high.
    setItemStacking(table, { clearanceUnder: 700 })
    expect(store.getState().setItemSize(table, { height: 500 })).toBe(true)
    expect(itemOf(store, table).clearanceUnder).toBeLessThan(500)
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })

  it('stops warning about an item when told so', () => {
    const store = createEditorStore()
    store.getState().addItem(LAMP, { x: 0, y: 0 })
    const other = store.getState().addItem(LAMP, { x: 100, y: 0 })
    expect(store.getState().collidingItemIds.size).toBe(2)
    store.getState().setItemStacking(other, { ignoreOverlap: true })
    expect(store.getState().collidingItemIds.size).toBe(0)
    store.getState().setItemStacking(other, { ignoreOverlap: false })
    expect(itemOf(store, other)).not.toHaveProperty('ignoreOverlap')
    expect(store.getState().collidingItemIds.size).toBe(2)
  })
})

describe('a U-shaped item', () => {
  it('starts with arms and a back of a sensible size, which can be set and follow the item', () => {
    const store = createEditorStore()
    const sofa = store.getState().addItem(
      {
        kind: 'sofa',
        name: 'Sofa',
        width: 3000,
        depth: 2000,
        height: 850,
        color: '#fbc1b8',
      },
      { x: 0, y: 0 },
    )
    store.getState().setItemShape(sofa, 'u')
    expect(itemOf(store, sofa).shape).toEqual({
      kind: 'u',
      armWidth: 900,
      seatDepth: 1000,
    })
    const { setItemArms } = store.getState()
    expect(setItemArms(sofa, { armWidth: 1000, seatDepth: 900 })).toBe(true)
    expect(setItemArms(sofa, { armWidth: 1500 })).toBe(false)
    expect(setItemArms(sofa, { seatDepth: 2000 })).toBe(false)
    // Half as wide: the arms keep their share.
    expect(store.getState().setItemSize(sofa, { width: 1500 })).toBe(true)
    expect(itemOf(store, sofa).shape).toEqual({
      kind: 'u',
      armWidth: 500,
      seatDepth: 900,
    })
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })
})

describe('furniture in front of a window', () => {
  it('is kept track of', () => {
    const store = createEditorStore()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room')
    store.getState().setTool('window')
    store.getState().placeOpening({ x: 2000, y: -75 }, 0)
    const wardrobe = store.getState().addItem(
      {
        kind: 'wardrobe',
        name: 'Wardrobe',
        width: 1000,
        depth: 600,
        height: 2000,
        color: '#fde8b0',
      },
      { x: 2000, y: 300 },
    )
    expect([...store.getState().windowBlockedItemIds]).toEqual([wardrobe])
    store.getState().moveItem(wardrobe, { x: 0, y: 1500 })
    expect(store.getState().windowBlockedItemIds.size).toBe(0)
  })
})

describe('cases from the review of schema version 4', () => {
  it('stands a lamp on the desk, not on the shelf above it or the rug under it', () => {
    const store = createEditorStore()
    store.getState().addItem({ ...TABLE, name: 'Desk' }, { x: 0, y: 0 })
    store.getState().addItem(
      {
        kind: 'rug',
        name: 'Rug',
        width: 2000,
        depth: 1400,
        height: 10,
        color: '#fde8b0',
      },
      { x: 0, y: 0 },
    )
    store.getState().addItem(
      {
        kind: 'shelf',
        name: 'Shelf',
        width: 1000,
        depth: 250,
        height: 300,
        color: '#fde8b0',
        elevation: 1800,
      },
      { x: 0, y: 0 },
    )
    const lamp = store.getState().addItem(LAMP, { x: 0, y: 0 })
    expect(store.getState().standItemOn(lamp)).toBe(true)
    expect(itemOf(store, lamp).elevation).toBe(750)
    // Asked again, it stays where it is.
    expect(store.getState().standItemOn(lamp)).toBe(true)
    expect(itemOf(store, lamp).elevation).toBe(750)
  })

  it('does not flip a side a pocket door does not have', () => {
    const { store, id, openingOf } = storeWithDoor()
    store.getState().setDoorKind(id, 'pocket')
    const before = store.getState().plan
    store.getState().flipDoor(id, 'swing')
    expect(store.getState().plan).toBe(before)
    store.getState().flipDoor(id, 'hinge')
    expect(openingOf()).toMatchObject({ hinge: 'end' })
  })
})

describe('a thing that stands on other things', () => {
  it('lands on the table it is dropped on, and on the floor elsewhere', () => {
    const store = createEditorStore()
    store.getState().addItem(TABLE, { x: 0, y: 0 })
    const onTable = store
      .getState()
      .addItem({ ...LAMP, standsOnThings: true }, { x: 100, y: 0 })
    const aside = store
      .getState()
      .addItem({ ...LAMP, standsOnThings: true }, { x: 5000, y: 0 })
    expect(itemOf(store, onTable).elevation).toBe(750)
    expect(itemOf(store, aside).elevation).toBe(0)
    expect(itemOf(store, onTable)).not.toHaveProperty('standsOnThings')
    expect(() => parsePlan(store.getState().plan)).not.toThrow()
  })
})
