import { describe, expect, it } from 'vitest'
import { planSchema } from '#/domain'
import { createMemoryImageStore } from '../underlay/imageStore'
import { createEditorStore } from './editorStore'

const png = (name = 'plan.png') => new File(['x'], name, { type: 'image/png' })

function newStore() {
  const images = createMemoryImageStore(async () => ({
    width: 2000,
    height: 1000,
  }))
  const store = createEditorStore({ images })
  store.getState().setCanvasSize({ width: 1000, height: 800 })
  return { store, images }
}

async function storeWithUnderlay() {
  const context = newStore()
  await context.store.getState().addUnderlayFile(png())
  return context
}

describe('addUnderlayFile', () => {
  it('places the image in the middle of the view, at 80% of it', async () => {
    const { store } = await storeWithUnderlay()
    const state = store.getState()
    // The view is 10 m x 8 m (1000 x 800 px at 0.1 px/mm) around the origin; 80% is 8 m wide.
    expect(state.plan.underlay).toEqual({
      imageId: state.underlayImage?.id,
      x: -4000,
      y: -2000,
      mmPerPixel: 4,
      opacity: 0.5,
      locked: false,
    })
    expect(state.underlayImage).toMatchObject({
      name: 'plan.png',
      width: 2000,
      height: 1000,
    })
    expect(state.underlayError).toBeNull()
    expect(planSchema.safeParse(state.plan).success).toBe(true)
  })

  it('reports a refused file and keeps the current image', async () => {
    const { store } = await storeWithUnderlay()
    const before = store.getState().plan.underlay
    const accepted = await store
      .getState()
      .addUnderlayFile(new File(['x'], 'a.pdf', { type: 'application/pdf' }))
    expect(accepted).toBe(false)
    expect(store.getState().underlayError).toBe('unsupported-type')
    expect(store.getState().plan.underlay).toBe(before)
  })

  it('replaces the previous image and forgets it', async () => {
    const { store, images } = await storeWithUnderlay()
    const firstId = store.getState().underlayImage?.id ?? ''
    await store.getState().addUnderlayFile(png('other.png'))
    expect(store.getState().underlayImage?.name).toBe('other.png')
    expect(await images.get(firstId)).toBeNull()
  })

  it('clears an earlier error on success', async () => {
    const { store } = newStore()
    await store
      .getState()
      .addUnderlayFile(new File(['x'], 'a.txt', { type: 'text/plain' }))
    await store.getState().addUnderlayFile(png())
    expect(store.getState().underlayError).toBeNull()
  })
})

describe('underlay settings', () => {
  it('sets opacity within 10% to 100%', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().setUnderlayOpacity(0.8)
    expect(store.getState().plan.underlay?.opacity).toBe(0.8)
    store.getState().setUnderlayOpacity(5)
    expect(store.getState().plan.underlay?.opacity).toBe(1)
    store.getState().setUnderlayOpacity(0)
    expect(store.getState().plan.underlay?.opacity).toBe(0.1)
  })

  it('moves only while unlocked', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().moveUnderlay({ x: 100.4, y: -50 })
    expect(store.getState().plan.underlay).toMatchObject({ x: -3900, y: -2050 })
    store.getState().setUnderlayLocked(true)
    store.getState().moveUnderlay({ x: 100, y: 100 })
    expect(store.getState().plan.underlay).toMatchObject({
      x: -3900,
      y: -2050,
      locked: true,
    })
  })

  it('removes the image from the plan and from storage', async () => {
    const { store, images } = await storeWithUnderlay()
    const id = store.getState().underlayImage?.id ?? ''
    store.getState().setTool('calibrate')
    await store.getState().removeUnderlay()
    const state = store.getState()
    expect(state.plan.underlay).toBeUndefined()
    expect(state.underlayImage).toBeNull()
    expect(state.tool).toBe('select')
    expect(await images.get(id)).toBeNull()
    expect(planSchema.safeParse(state.plan).success).toBe(true)
  })

  it('does nothing without an image', () => {
    const { store } = newStore()
    const before = store.getState().plan
    store.getState().setUnderlayOpacity(0.3)
    store.getState().setUnderlayLocked(true)
    store.getState().moveUnderlay({ x: 1, y: 1 })
    expect(store.getState().plan).toBe(before)
  })
})

describe('calibration', () => {
  it('needs an image', () => {
    const { store } = newStore()
    store.getState().setTool('calibrate')
    expect(store.getState().tool).toBe('select')
  })

  it('collects two points, then starts over on a third', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().setTool('calibrate')
    expect(store.getState().calibration).toEqual({
      a: null,
      b: null,
      cursor: null,
    })

    store.getState().addCalibrationPoint({ x: 0, y: 0 })
    store.getState().setCalibrationCursor({ x: 500, y: 0 })
    store.getState().addCalibrationPoint({ x: 2000, y: 0 })
    expect(store.getState().calibration).toMatchObject({
      a: { x: 0, y: 0 },
      b: { x: 2000, y: 0 },
    })

    store.getState().addCalibrationPoint({ x: 100, y: 100 })
    expect(store.getState().calibration).toMatchObject({
      a: { x: 100, y: 100 },
      b: null,
    })
  })

  it('ignores a second point on top of the first', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().setTool('calibrate')
    store.getState().addCalibrationPoint({ x: 0, y: 0 })
    store.getState().addCalibrationPoint({ x: 0, y: 0 })
    expect(store.getState().calibration?.b).toBeNull()
  })

  it('applies the real length, locks the image and returns to the select tool', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().setTool('calibrate')
    store.getState().addCalibrationPoint({ x: 0, y: 0 })
    store.getState().addCalibrationPoint({ x: 2000, y: 0 })
    expect(store.getState().applyCalibration(4000)).toBe(true)

    const state = store.getState()
    expect(state.plan.underlay).toMatchObject({
      mmPerPixel: 8,
      locked: true,
      x: -8000,
      y: -4000,
    })
    expect(state.tool).toBe('select')
    expect(state.calibration).toBeNull()
    expect(planSchema.safeParse(state.plan).success).toBe(true)
  })

  it('cannot be applied before both points are set or with a bad length', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().setTool('calibrate')
    store.getState().addCalibrationPoint({ x: 0, y: 0 })
    expect(store.getState().applyCalibration(4000)).toBe(false)
    store.getState().addCalibrationPoint({ x: 2000, y: 0 })
    expect(store.getState().applyCalibration(0)).toBe(false)
    expect(store.getState().tool).toBe('calibrate')
  })

  it('clearDraft restarts the measurement but keeps the tool', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().setTool('calibrate')
    store.getState().addCalibrationPoint({ x: 0, y: 0 })
    store.getState().clearDraft()
    expect(store.getState().calibration).toEqual({
      a: null,
      b: null,
      cursor: null,
    })
    expect(store.getState().tool).toBe('calibrate')
  })

  it('is dropped when another tool is chosen', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().setTool('calibrate')
    store.getState().setTool('rect')
    expect(store.getState().calibration).toBeNull()
  })
})
