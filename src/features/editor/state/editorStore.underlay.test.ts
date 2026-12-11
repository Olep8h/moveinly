import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createRectRoom,
  planSchema,
  visibleUnderlayBounds,
  visibleUnderlayWidth,
} from '#/domain'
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

describe('overlapping image requests', () => {
  /** An image store whose `add` resolves only when the test says so. */
  function slowImages() {
    const inner = createMemoryImageStore(async () => ({
      width: 2000,
      height: 1000,
    }))
    const gates: Array<() => void> = []
    return {
      images: {
        ...inner,
        add: async (file: File) => {
          await new Promise<void>((resolve) => gates.push(resolve))
          return inner.add(file)
        },
      },
      /** Lets the n-th pending add finish. */
      release: (index: number) => gates[index](),
      inner,
    }
  }

  it('keeps the image picked last, whichever finishes loading first', async () => {
    const { images, release } = slowImages()
    const store = createEditorStore({ images })
    const first = store.getState().addUnderlayFile(png('first.png'))
    const second = store.getState().addUnderlayFile(png('second.png'))
    release(1)
    expect(await second).toBe(true)
    release(0)
    expect(await first).toBe(false)
    expect(store.getState().underlayImage?.name).toBe('second.png')
  })

  it('does not bring back an image removed while it was loading', async () => {
    const { images, release, inner } = slowImages()
    const store = createEditorStore({ images })
    const adding = store.getState().addUnderlayFile(png())
    await store.getState().removeUnderlay()
    release(0)
    expect(await adding).toBe(false)
    expect(store.getState().plan.underlay).toBeUndefined()
    expect(store.getState().underlayImage).toBeNull()
    // The discarded image is not left behind in storage.
    const result = await inner.add(png('probe.png'))
    expect(result.ok).toBe(true)
  })
})

describe('replacing the image', () => {
  it('keeps the opacity the user chose', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().setUnderlayOpacity(0.3)
    await store.getState().addUnderlayFile(png('cleaner-scan.png'))
    expect(store.getState().plan.underlay).toMatchObject({
      opacity: 0.3,
      locked: false,
    })
  })
})

describe('setUnderlayWidth', () => {
  it('scales the image to a real width around its centre and locks it', async () => {
    const { store } = await storeWithUnderlay()
    // 8 m wide and 4 m tall around the origin; make it 12 m wide.
    expect(store.getState().setUnderlayWidth(12000)).toBe(true)
    expect(store.getState().plan.underlay).toMatchObject({
      mmPerPixel: 6,
      x: -6000,
      y: -3000,
      locked: true,
    })
  })

  it('with the image cut down, shows and sets the width of the part shown', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 2000, y: 1000 }, 'Hall')
    expect(store.getState().setUnderlayWholeSheet(false)).toBe(true)
    const image = store.getState().underlayImage
    const before = store.getState().plan.underlay
    if (!image || !before) throw new Error('no image')
    // 1076 of the image's 2000 px are shown, at 4 mm a pixel.
    expect(visibleUnderlayWidth(before, image)).toBe(4304)
    expect(store.getState().setUnderlayWidth(8608)).toBe(true)
    const after = store.getState().plan.underlay
    if (!after) throw new Error('no image')
    expect(after.mmPerPixel).toBe(8)
    expect(visibleUnderlayWidth(after, image)).toBe(8608)
    expect(after.crop).toEqual(before.crop)
    expect(after.locked).toBe(true)
  })

  it('refuses a width for the part shown that would make the whole image absurdly wide', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 2000, y: 1000 }, 'Hall')
    store.getState().setUnderlayWholeSheet(false)
    const before = store.getState().plan
    // 400 m for 1076 of 2000 px: the whole image would be about 743 m wide.
    expect(store.getState().setUnderlayWidth(400_000)).toBe(false)
    expect(store.getState().plan).toBe(before)
  })

  it('refuses a width outside half a metre to 500 metres', async () => {
    const { store } = await storeWithUnderlay()
    const before = store.getState().plan
    expect(store.getState().setUnderlayWidth(499)).toBe(false)
    expect(store.getState().setUnderlayWidth(500_001)).toBe(false)
    expect(store.getState().setUnderlayWidth(NaN)).toBe(false)
    expect(store.getState().plan).toBe(before)
  })
})

describe('the whole sheet or the part around the plan', () => {
  // The image is 2000 x 1000 px at 4 mm a pixel, its top-left corner at (-4000, -2000).
  it('cannot cut the image down while nothing is drawn', async () => {
    const { store } = await storeWithUnderlay()
    const before = store.getState().plan
    expect(store.getState().setUnderlayWholeSheet(false)).toBe(false)
    expect(store.getState().plan).toBe(before)
  })

  it('cuts it down around the rooms and shows it whole again, outside the history', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 2000, y: 1000 }, 'Hall')
    const historyBefore = store.getState().canUndo
    expect(store.getState().setUnderlayWholeSheet(false)).toBe(true)
    // The room with its walls, and a metre more on each side: -1150..3150 by -1150..2150 mm,
    // down to the image's bottom edge.
    expect(store.getState().plan.underlay?.crop).toEqual({
      x: 712,
      y: 212,
      width: 1076,
      height: 788,
    })
    expect(planSchema.safeParse(store.getState().plan).success).toBe(true)

    expect(store.getState().setUnderlayWholeSheet(true)).toBe(true)
    expect(store.getState().plan.underlay).not.toHaveProperty('crop')
    expect(store.getState().canUndo).toBe(historyBefore)
    store.getState().undo()
    expect(store.getState().plan.rooms).toEqual([])
    expect(store.getState().plan.underlay).not.toHaveProperty('crop')
  })

  it('keeps the crop on the same part of the picture when the image moves or is scaled', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 2000, y: 1000 }, 'Hall')
    store.getState().setUnderlayWholeSheet(false)
    const crop = store.getState().plan.underlay?.crop
    store.getState().moveUnderlay({ x: 500, y: 0 })
    expect(store.getState().plan.underlay?.crop).toEqual(crop)
    // Scaled around the middle of the part shown, which stays where it was.
    const image = store.getState().underlayImage
    const underlay = store.getState().plan.underlay
    if (!image || !underlay) throw new Error('no image')
    const middle = (bounds: ReturnType<typeof visibleUnderlayBounds>) => ({
      x: bounds.x + bounds.width / 2,
      y: bounds.y + bounds.height / 2,
    })
    const before = middle(visibleUnderlayBounds(underlay, image))
    expect(store.getState().setUnderlayWidth(12_000)).toBe(true)
    const after = store.getState().plan.underlay
    if (!after) throw new Error('no image')
    expect(after.crop).toEqual(crop)
    const moved = middle(visibleUnderlayBounds(after, image))
    expect(moved.x).toBeCloseTo(before.x, -1)
    expect(moved.y).toBeCloseTo(before.y, -1)
  })

  it('a new image comes whole', async () => {
    const { store } = await storeWithUnderlay()
    store.getState().addRectRoom({ x: 0, y: 0 }, { x: 2000, y: 1000 }, 'Hall')
    store.getState().setUnderlayWholeSheet(false)
    await store.getState().addUnderlayFile(png('other.png'))
    expect(store.getState().plan.underlay).not.toHaveProperty('crop')
  })
})

describe('calibration limits', () => {
  it('refuses a result that would make the image absurdly large or small', async () => {
    const { store } = await storeWithUnderlay()
    const before = store.getState().plan
    store.getState().setTool('calibrate')
    store.getState().addCalibrationPoint({ x: 0, y: 0 })
    store.getState().addCalibrationPoint({ x: 10, y: 0 })
    // 10 mm on the plan is "really" 100 m: the 8 m image would become 80 km wide.
    expect(store.getState().applyCalibration(100_000)).toBe(false)
    expect(store.getState().plan).toBe(before)
    expect(store.getState().tool).toBe('calibrate')
  })
})

describe('markUnderlayUnreadable', () => {
  it('says the image could not be shown, and keeps it: the failure may pass', async () => {
    const { store, images } = await storeWithUnderlay()
    const id = store.getState().underlayImage?.id ?? ''
    const { underlay } = store.getState().plan
    store.getState().markUnderlayUnreadable()
    expect(store.getState().underlayError).toBe('not-shown')
    // Position and scale are work the user did; only they decide to throw them away.
    expect(store.getState().plan.underlay).toEqual(underlay)
    expect(await images.get(id)).not.toBeNull()
  })
})

describe('an image store that fails', () => {
  it('reports that the image could not be stored instead of failing silently', async () => {
    const store = createEditorStore({
      images: {
        add: async () => {
          throw new Error('QuotaExceededError')
        },
        get: async () => null,
        remove: async () => {},
      },
    })
    expect(await store.getState().addUnderlayFile(png())).toBe(false)
    expect(store.getState().underlayError).toBe('not-stored')
    expect(store.getState().plan.underlay).toBeUndefined()
  })
})

describe('opening a stored plan', () => {
  const underlay = {
    imageId: 'stored-image',
    x: 100,
    y: 200,
    mmPerPixel: 10,
    opacity: 0.4,
    locked: true,
  }
  const storedPlan = () => ({ ...createEmptyPlan(), underlay })

  it('starts from the given plan, with nothing to undo', () => {
    const plan = {
      ...createEmptyPlan(),
      rooms: [createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })],
    }
    const store = createEditorStore({ plan })
    expect(store.getState().plan).toBe(plan)
    expect(store.getState().canUndo).toBe(false)
    // New rooms are numbered after the ones that are there.
    expect(store.getState().roomsCreated).toBe(1)
  })

  it('loads the plan image from the image store', async () => {
    const image = {
      id: 'stored-image',
      blob: new Blob(['x']),
      name: 'plan.png',
      width: 800,
      height: 600,
    }
    const images = {
      add: async () => ({ ok: false as const, reason: 'unreadable' as const }),
      get: async (id: string) => (id === image.id ? image : null),
      remove: async () => {},
    }
    const store = createEditorStore({ plan: storedPlan(), images })
    await store.getState().loadUnderlayImage()
    expect(store.getState().underlayImage).toBe(image)
    expect(store.getState().plan.underlay).toEqual(underlay)
  })

  it('forgets a plan image whose file is gone', async () => {
    const store = createEditorStore({ plan: storedPlan() })
    await store.getState().loadUnderlayImage()
    expect(store.getState().underlayImage).toBeNull()
    expect(store.getState().plan.underlay).toBeUndefined()
    expect(store.getState().canUndo).toBe(false)
    // Said, not silent: the person learns the image is no longer on the plan.
    expect(store.getState().underlayError).toBe('missing')
  })

  it('keeps the plan image and says so when it cannot be read, and reads it on "Try again"', async () => {
    const image = {
      id: 'stored-image',
      blob: new Blob(['x']),
      name: 'plan.png',
      width: 800,
      height: 600,
    }
    let isReadable = false
    const images = {
      add: async () => ({ ok: false as const, reason: 'unreadable' as const }),
      get: async () => {
        if (!isReadable) throw new Error('IndexedDB is closing')
        return image
      },
      remove: async () => {},
    }
    const store = createEditorStore({ plan: storedPlan(), images })
    await expect(store.getState().loadUnderlayImage()).resolves.toBeUndefined()
    expect(store.getState().underlayImage).toBeNull()
    expect(store.getState().plan.underlay).toEqual(underlay)
    expect(store.getState().underlayError).toBe('not-loaded')

    isReadable = true
    await store.getState().loadUnderlayImage()
    expect(store.getState().underlayImage).toBe(image)
    expect(store.getState().underlayError).toBeNull()
  })
})
