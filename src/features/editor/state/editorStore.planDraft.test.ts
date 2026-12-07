import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom } from '#/domain'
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
