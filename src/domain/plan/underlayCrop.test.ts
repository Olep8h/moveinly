import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createWall,
} from './factory'
import { underlayCropSchema } from './schema'
import {
  cropAroundPlan,
  visibleCrop,
  visibleUnderlayBounds,
} from './underlayCrop'
import type { PlanDocument, Underlay } from './schema'

const IMAGE = { width: 2000, height: 1000 }
/** 10 mm a pixel, the image's top-left corner at the origin: the plan is 20 x 10 m. */
const UNDERLAY: Underlay = {
  imageId: 'img',
  x: 0,
  y: 0,
  mmPerPixel: 10,
  opacity: 0.5,
  locked: true,
}

function planWith(rest: Partial<PlanDocument>): PlanDocument {
  return { ...createEmptyPlan(), wallThickness: 100, ...rest }
}

describe('visibleCrop', () => {
  it('is the whole image without a crop', () => {
    expect(visibleCrop(UNDERLAY, IMAGE)).toEqual({
      x: 0,
      y: 0,
      width: 2000,
      height: 1000,
    })
  })

  it('is the crop when it lies on the image', () => {
    const crop = { x: 100, y: 50, width: 500, height: 400 }
    expect(visibleCrop({ ...UNDERLAY, crop }, IMAGE)).toEqual(crop)
  })

  it('is clamped to the image', () => {
    const crop = { x: 1800, y: 900, width: 500, height: 400 }
    expect(visibleCrop({ ...UNDERLAY, crop }, IMAGE)).toEqual({
      x: 1800,
      y: 900,
      width: 200,
      height: 100,
    })
  })

  it('shows the whole image when the crop misses it', () => {
    const crop = { x: 3000, y: 0, width: 500, height: 400 }
    expect(visibleCrop({ ...UNDERLAY, crop }, IMAGE)).toEqual({
      x: 0,
      y: 0,
      width: 2000,
      height: 1000,
    })
  })
})

describe('visibleUnderlayBounds', () => {
  it('is the whole image on the plan without a crop', () => {
    expect(
      visibleUnderlayBounds({ ...UNDERLAY, x: 1000, y: 500 }, IMAGE),
    ).toEqual({ x: 1000, y: 500, width: 20_000, height: 10_000 })
  })

  it('is the cropped part on the plan, moving with the image', () => {
    const underlay = {
      ...UNDERLAY,
      x: 1000,
      y: 500,
      mmPerPixel: 5,
      crop: { x: 100, y: 50, width: 500, height: 400 },
    }
    expect(visibleUnderlayBounds(underlay, IMAGE)).toEqual({
      x: 1500,
      y: 750,
      width: 2500,
      height: 2000,
    })
  })
})

describe('cropAroundPlan', () => {
  it('is null when nothing is drawn', () => {
    expect(cropAroundPlan(createEmptyPlan(), UNDERLAY, IMAGE)).toBeNull()
  })

  it('leaves at least a metre around a small flat, walls included', () => {
    // A 3 x 2 m room at (5 m, 3 m): its walls reach 100 mm out; 10 % of 3.2 m is less than a metre.
    const plan = planWith({
      rooms: [createRectRoom({ x: 5000, y: 3000, width: 3000, depth: 2000 })],
    })
    expect(cropAroundPlan(plan, UNDERLAY, IMAGE)).toEqual({
      x: 390,
      y: 190,
      width: 520,
      height: 420,
    })
  })

  it('leaves a tenth of the larger side around a large flat', () => {
    // 18 x 5 m, with its walls 18.2 x 5.2 m: a margin of 1.82 m, clamped to the image's sides.
    const plan = planWith({
      rooms: [createRectRoom({ x: 1000, y: 2000, width: 18_000, depth: 5000 })],
    })
    expect(cropAroundPlan(plan, UNDERLAY, IMAGE)).toEqual({
      x: 0,
      y: 8,
      width: 2000,
      height: 884,
    })
  })

  it('counts free walls, not furniture', () => {
    const plan = planWith({
      walls: [createWall({ a: { x: 5000, y: 5000 }, b: { x: 7000, y: 5000 } })],
      items: [
        createItem({
          kind: 'sofa',
          name: 'Sofa',
          x: 18_000,
          y: 9000,
          width: 2000,
          depth: 900,
          height: 800,
          color: '#fbc1b8',
        }),
      ],
    })
    const crop = cropAroundPlan(plan, UNDERLAY, IMAGE)
    expect(crop?.x).toBe(400)
    expect(crop?.width).toBe(400)
  })

  it('follows the image when it is moved and scaled', () => {
    const plan = planWith({
      rooms: [createRectRoom({ x: 5000, y: 3000, width: 3000, depth: 2000 })],
    })
    const moved = { ...UNDERLAY, x: 1000, y: 1000, mmPerPixel: 5 }
    expect(cropAroundPlan(plan, moved, IMAGE)).toEqual({
      x: 580,
      y: 180,
      width: 1040,
      // Down to the image's bottom edge.
      height: 820,
    })
  })

  it('is null when the rooms lie off the image', () => {
    const plan = planWith({
      rooms: [createRectRoom({ x: 50_000, y: 0, width: 3000, depth: 2000 })],
    })
    expect(cropAroundPlan(plan, UNDERLAY, IMAGE)).toBeNull()
  })

  it('gives a crop the schema accepts', () => {
    const plan = planWith({
      rooms: [createRectRoom({ x: 5000, y: 3000, width: 3333, depth: 2111 })],
    })
    const crop = cropAroundPlan(plan, { ...UNDERLAY, mmPerPixel: 3.7 }, IMAGE)
    expect(underlayCropSchema.safeParse(crop).success).toBe(true)
  })
})
