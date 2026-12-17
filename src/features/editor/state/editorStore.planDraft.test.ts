import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createRectRoom,
  cropAroundPlan,
  mmToPx,
} from '#/domain'
import type { Viewport } from '#/domain'
import { createMemoryImageStore } from '../underlay/imageStore'
import { createEditorStore } from './editorStore'

const underlay = {
  imageId: 'sheet',
  x: 0,
  y: 0,
  mmPerPixel: 5,
  opacity: 0.5,
  locked: true,
}

function storeWithPicture() {
  return createEditorStore({
    images: createMemoryImageStore(),
    plan: { ...createEmptyPlan(), underlay },
  })
}

const draft = {
  ...createEmptyPlan(),
  wallThickness: 120,
  rooms: [
    createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000, name: 'Hall' }),
    createRectRoom({ x: 4120, y: 0, width: 3000, depth: 3000, name: 'Bath' }),
  ],
}

describe('applyPlanDraft', () => {
  it('puts the draft on the plan over the picture, as one undo step', () => {
    const store = storeWithPicture()
    expect(store.getState().applyPlanDraft(draft)).toBe(true)
    const state = store.getState()
    expect(state.plan.rooms.map((room) => room.name)).toEqual(['Hall', 'Bath'])
    expect(state.plan.wallThickness).toBe(120)
    expect(state.plan.underlay).toEqual(underlay)
    expect(state.toast).toMatchObject({
      kind: 'draft-added',
      rooms: 2,
      doors: 0,
      windows: 0,
    })
    state.undo()
    expect(store.getState().plan.rooms).toEqual([])
    expect(store.getState().plan.underlay).toEqual(underlay)
  })
  it('"Undo" in the message takes the draft back while it is the last step', () => {
    const store = storeWithPicture()
    store.getState().applyPlanDraft(draft)
    const toast = store.getState().toast
    if (toast === null) throw new Error('no message')
    expect(store.getState().undoCatalogueChoice(toast.historyStep)).toBe(true)
    expect(store.getState().plan.rooms).toEqual([])
  })
  it('changes nothing for an empty draft', () => {
    const store = storeWithPicture()
    expect(store.getState().applyPlanDraft(createEmptyPlan())).toBe(false)
    expect(store.getState().canUndo).toBe(false)
  })
})

describe('the box made from the size of a flat', () => {
  it('opens "Divide it with walls" for its layout, and is one step back', () => {
    const store = storeWithPicture()
    expect(store.getState().applyPlanDraft(draft, '2+kk')).toBe(true)
    expect(store.getState().divideGuide).toEqual({ layout: '2+kk' })
    const toast = store.getState().toast
    expect(toast?.kind).toBe('box-added')
    expect(store.getState().undoPlanDraft(toast?.historyStep ?? -1)).toBe(true)
    expect(store.getState().plan.rooms).toEqual([])
  })
  it('a draft from a picture opens nothing', () => {
    const store = storeWithPicture()
    store.getState().applyPlanDraft(draft)
    expect(store.getState().divideGuide).toBeNull()
  })
})

describe('applyPlanDraft over work', () => {
  it('refuses a plan that holds anything, a product alone included', () => {
    const store = createEditorStore({
      images: createMemoryImageStore(),
      plan: {
        ...createEmptyPlan(),
        underlay,
        products: [{ id: 'p1', name: 'Sofa', bought: false }],
      },
    })
    expect(store.getState().applyPlanDraft(draft)).toBe(false)
    expect(store.getState().plan.products.map((p) => p.id)).toEqual(['p1'])
    expect(store.getState().plan.rooms).toEqual([])
  })
})

describe('applyPlanDraft and the view', () => {
  /** A sheet of 4000 x 3000 px at 5 mm a pixel: 20 x 15 m; the draft's rooms are 7 x 3 m of it. */
  const sheetImages = () =>
    createMemoryImageStore(async () => ({ width: 4000, height: 3000 }))
  const size = { width: 1280, height: 800 }
  const roomsBox = { minX: -120, minY: -120, maxX: 7240, maxY: 3120 }

  function expectRoomsToFill(viewport: Viewport) {
    // The rooms are in the view and take a good part of it: not the whole sheet's 20 m.
    const topLeft = mmToPx({ x: roomsBox.minX, y: roomsBox.minY }, viewport)
    const bottomRight = mmToPx({ x: roomsBox.maxX, y: roomsBox.maxY }, viewport)
    expect(topLeft.x).toBeGreaterThanOrEqual(0)
    expect(topLeft.y).toBeGreaterThanOrEqual(0)
    expect(bottomRight.x).toBeLessThanOrEqual(size.width)
    expect(bottomRight.y).toBeLessThanOrEqual(size.height)
    expect(bottomRight.x - topLeft.x).toBeGreaterThan(size.width / 2)
  }

  async function sheetStore() {
    const images = sheetImages()
    const added = await images.add(
      new File(['x'], 'sheet.jpg', { type: 'image/jpeg' }),
    )
    if (!added.ok) throw new Error('not stored')
    const sheetUnderlay = {
      ...underlay,
      imageId: added.image.id,
      crop: cropAroundPlan(draft, underlay, added.image) ?? undefined,
    }
    const store = createEditorStore({
      images,
      plan: { ...createEmptyPlan(), underlay: sheetUnderlay },
    })
    return store
  }

  it('fits the rooms when the picture loaded first (the view was on the sheet)', async () => {
    const store = await sheetStore()
    store.getState().setCanvasSize(size)
    await store.getState().loadUnderlayImage()
    store.getState().applyPlanDraft(draft)
    expectRoomsToFill(store.getState().viewport)
  })

  it('still fits the rooms when the picture loads after the draft', async () => {
    const store = await sheetStore()
    store.getState().setCanvasSize(size)
    store.getState().applyPlanDraft(draft)
    await store.getState().loadUnderlayImage()
    expect(store.getState().underlayImage).not.toBeNull()
    expectRoomsToFill(store.getState().viewport)
    // The view is fitted again with the part of the picture around the rooms: the same as "fit".
    const opened = store.getState().viewport
    store.getState().resetView()
    expect(store.getState().viewport).toEqual(opened)
  })

  it('leaves a view the person moved when the picture comes later', async () => {
    const store = await sheetStore()
    store.getState().setCanvasSize(size)
    store.getState().applyPlanDraft(draft)
    store.getState().panBy(40, 0)
    const moved = store.getState().viewport
    await store.getState().loadUnderlayImage()
    expect(store.getState().viewport).toEqual(moved)
  })

  it('"Undo" in the message takes the draft back with the cut: the whole sheet, fitted', async () => {
    const store = await sheetStore()
    store.getState().setCanvasSize(size)
    await store.getState().loadUnderlayImage()
    store.getState().applyPlanDraft(draft)
    const toast = store.getState().toast
    if (toast === null) throw new Error('no message')
    expect(store.getState().undoPlanDraft(toast.historyStep)).toBe(true)
    const state = store.getState()
    expect(state.plan.rooms).toEqual([])
    expect(state.plan.underlay?.crop).toBeUndefined()
    expect(state.plan.underlay?.imageId).toBeDefined()
    expect(state.toast).toBeNull()
    // The whole 20 m sheet is in view.
    expect(
      mmToPx({ x: 20_000, y: 15_000 }, state.viewport).x,
    ).toBeLessThanOrEqual(size.width)
    // The cut is not a step of its own: nothing is left to undo, the draft can be redone.
    expect(state.canUndo).toBe(false)
    state.redo()
    expect(store.getState().plan.rooms).toHaveLength(2)
  })

  it('Ctrl+Z takes the draft back but keeps the cut (the picture is not history)', async () => {
    const store = await sheetStore()
    await store.getState().loadUnderlayImage()
    const crop = store.getState().plan.underlay?.crop
    expect(crop).toBeDefined()
    store.getState().applyPlanDraft(draft)
    store.getState().undo()
    expect(store.getState().plan.rooms).toEqual([])
    expect(store.getState().plan.underlay?.crop).toEqual(crop)
  })

  it('"Undo" in the message does nothing once the draft is no longer the last step', async () => {
    const store = await sheetStore()
    await store.getState().loadUnderlayImage()
    const crop = store.getState().plan.underlay?.crop
    store.getState().applyPlanDraft(draft)
    const toast = store.getState().toast
    if (toast === null) throw new Error('no message')
    const [hall] = store.getState().plan.rooms
    store.getState().renameRoom(hall.id, 'Entrance')
    expect(store.getState().undoPlanDraft(toast.historyStep)).toBe(false)
    expect(store.getState().notice).toBe('choice-not-last')
    expect(store.getState().plan.rooms).toHaveLength(2)
    expect(store.getState().plan.underlay?.crop).toEqual(crop)
  })

  it('"fit" fits the rooms while the picture is cut down to them, the sheet once it is whole', async () => {
    const store = await sheetStore()
    store.getState().setCanvasSize(size)
    await store.getState().loadUnderlayImage()
    store.getState().applyPlanDraft(draft)
    store.getState().zoomBy(0.1)
    store.getState().resetView()
    expectRoomsToFill(store.getState().viewport)

    expect(store.getState().setUnderlayWholeSheet(true)).toBe(true)
    store.getState().resetView()
    const viewport = store.getState().viewport
    // The whole 20 m sheet is in view now.
    expect(mmToPx({ x: 20_000, y: 15_000 }, viewport).x).toBeLessThanOrEqual(
      size.width,
    )
  })
})
