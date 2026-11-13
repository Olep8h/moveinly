import { describe, expect, it } from 'vitest'
import { MAX_SCALE, MIN_SCALE, pxToMm } from '#/domain'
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
    expect(plan.schemaVersion).toBe(2)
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
})
