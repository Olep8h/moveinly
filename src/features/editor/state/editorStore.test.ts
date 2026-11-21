import {
  CURRENT_SCHEMA_VERSION,
  MAX_SCALE,
  MIN_SCALE,
  createEmptyPlan,
  createRectRoom,
  mmToPx,
  pxToMm,
} from '#/domain'
import { describe, expect, it } from 'vitest'
import { DEFAULT_SCALE, createEditorStore } from './editorStore'

function readyStore() {
  const store = createEditorStore()
  store.getState().setCanvasSize({ width: 800, height: 600 })
  return store
}

describe('editor store', () => {
  it('starts with an empty plan', () => {
    const { plan } = createEditorStore().getState()
    expect(plan.rooms).toEqual([])
    expect(plan.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
  })

  it('puts the plan origin in the middle of the canvas on first layout', () => {
    expect(readyStore().getState().viewport).toEqual({
      scale: DEFAULT_SCALE,
      offsetX: 400,
      offsetY: 300,
    })
  })

  it('keeps the view where it is when the canvas is resized later', () => {
    const store = readyStore()
    store.getState().panBy(30, -20)
    store.getState().setCanvasSize({ width: 1000, height: 700 })
    expect(store.getState().viewport).toMatchObject({
      offsetX: 430,
      offsetY: 280,
    })
    expect(store.getState().canvasSize).toEqual({ width: 1000, height: 700 })
  })

  it('ignores an empty canvas size', () => {
    const store = createEditorStore()
    store.getState().setCanvasSize({ width: 0, height: 0 })
    expect(store.getState().canvasSize).toBeNull()
  })

  it('pans by screen pixels', () => {
    const store = readyStore()
    store.getState().panBy(15, -40)
    expect(store.getState().viewport).toMatchObject({
      offsetX: 415,
      offsetY: 260,
    })
  })

  it('zooms around a given screen point', () => {
    const store = readyStore()
    const anchor = { x: 100, y: 500 }
    const before = pxToMm(anchor, store.getState().viewport)
    store.getState().zoomBy(2, anchor)
    const { viewport } = store.getState()
    expect(viewport.scale).toBeCloseTo(DEFAULT_SCALE * 2, 12)
    expect(pxToMm(anchor, viewport).x).toBeCloseTo(before.x, 6)
    expect(pxToMm(anchor, viewport).y).toBeCloseTo(before.y, 6)
  })

  it('zooms around the canvas centre when no point is given', () => {
    const store = readyStore()
    store.getState().zoomBy(2)
    expect(pxToMm({ x: 400, y: 300 }, store.getState().viewport).x).toBeCloseTo(
      0,
      6,
    )
  })

  it('stays within the scale limits', () => {
    const store = readyStore()
    for (let i = 0; i < 40; i++) store.getState().zoomBy(2)
    expect(store.getState().viewport.scale).toBe(MAX_SCALE)
    for (let i = 0; i < 80; i++) store.getState().zoomBy(0.5)
    expect(store.getState().viewport.scale).toBe(MIN_SCALE)
  })

  it('resets the view to the default', () => {
    const store = readyStore()
    store.getState().zoomBy(3, { x: 10, y: 10 })
    store.getState().panBy(200, 200)
    store.getState().resetView()
    expect(store.getState().viewport).toEqual({
      scale: DEFAULT_SCALE,
      offsetX: 400,
      offsetY: 300,
    })
  })

  it('creates independent stores', () => {
    const a = readyStore()
    const b = readyStore()
    a.getState().panBy(10, 10)
    expect(b.getState().viewport.offsetX).toBe(400)
  })

  it('shows the whole plan when a stored one is opened, clear of the panels', () => {
    const room = createRectRoom({
      x: 20_000,
      y: 30_000,
      width: 8000,
      depth: 3000,
    })
    const store = createEditorStore({
      plan: { ...createEmptyPlan(), rooms: [room] },
    })
    store.getState().setCanvasSize({ width: 1400, height: 800 })
    const { viewport } = store.getState()
    // The catalogue takes 272 px on the left, the side panels 288 px on the right.
    const left = mmToPx({ x: 20_000 - 150, y: 30_000 }, viewport).x
    const right = mmToPx({ x: 28_000 + 150, y: 30_000 }, viewport).x
    expect(left).toBeGreaterThanOrEqual(272)
    expect(right).toBeLessThanOrEqual(1400 - 288)
    expect((left + right) / 2).toBeCloseTo((272 + 1400 - 288) / 2)
  })

  it('goes back to the whole plan on reset, and to the origin when the plan is empty', () => {
    const store = readyStore()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room')
    store.getState().panBy(5000, 5000)
    store.getState().zoomBy(4)
    store.getState().resetView()
    const { viewport } = store.getState()
    // The middle of the room is in the middle of the 800 x 600 canvas (too narrow for side insets).
    expect(mmToPx({ x: 2000, y: 1500 }, viewport)).toEqual({ x: 400, y: 300 })
    // A small plan is not blown up beyond a comfortable scale.
    expect(viewport.scale).toBeLessThanOrEqual(0.15)

    store.getState().deleteSelection()
    store.getState().resetView()
    expect(store.getState().viewport).toEqual({
      scale: DEFAULT_SCALE,
      offsetX: 400,
      offsetY: 300,
    })
  })
})
