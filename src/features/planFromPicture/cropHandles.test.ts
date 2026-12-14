import { describe, expect, it } from 'vitest'
import {
  cornerKeyDelta,
  cornerPoint,
  drawnCrop,
  isInsideCrop,
  moveCropCorner,
  setCropCorner,
  startsNewCrop,
} from './cropHandles'
import { FULL_CROP, MIN_CROP_SHARE } from './prepare'

const crop = { left: 0.2, top: 0.3, right: 0.8, bottom: 0.9 }

describe('corner handles', () => {
  it('names where each corner is', () => {
    expect(cornerPoint(crop, 'top-left')).toEqual({ x: 0.2, y: 0.3 })
    expect(cornerPoint(crop, 'bottom-right')).toEqual({ x: 0.8, y: 0.9 })
    expect(cornerPoint(crop, 'top-right')).toEqual({ x: 0.8, y: 0.3 })
    expect(cornerPoint(crop, 'bottom-left')).toEqual({ x: 0.2, y: 0.9 })
  })

  it('moves the two edges of a corner and leaves the others', () => {
    expect(setCropCorner(crop, 'top-left', { x: 0.1, y: 0.05 })).toEqual({
      left: 0.1,
      top: 0.05,
      right: 0.8,
      bottom: 0.9,
    })
    expect(setCropCorner(crop, 'bottom-right', { x: 0.5, y: 0.6 })).toEqual({
      left: 0.2,
      top: 0.3,
      right: 0.5,
      bottom: 0.6,
    })
  })

  it('keeps a corner inside the picture and the crop wide enough', () => {
    expect(setCropCorner(crop, 'top-right', { x: 1.4, y: -0.2 })).toEqual({
      left: 0.2,
      top: 0,
      right: 1,
      bottom: 0.9,
    })
    const pushed = setCropCorner(crop, 'top-left', { x: 0.95, y: 0.95 })
    expect(pushed.left).toBeCloseTo(0.8 - MIN_CROP_SHARE)
    expect(pushed.top).toBeCloseTo(0.9 - MIN_CROP_SHARE)
  })

  it('moves a corner with the arrow keys, Shift for bigger steps', () => {
    expect(cornerKeyDelta('ArrowLeft', false)).toEqual({ x: -0.01, y: 0 })
    expect(cornerKeyDelta('ArrowDown', true)?.y).toBeCloseTo(0.1)
    expect(cornerKeyDelta('Enter', false)).toBeNull()
    const moved = moveCropCorner(crop, 'bottom-left', { x: -0.01, y: 0.05 })
    expect(moved.left).toBeCloseTo(0.19)
    expect(moved.bottom).toBeCloseTo(0.95)
    expect(moved.top).toBe(0.3)
  })
})

describe('drawing a new crop', () => {
  it('says whether a point is inside the crop', () => {
    expect(isInsideCrop(crop, { x: 0.5, y: 0.5 })).toBe(true)
    expect(isInsideCrop(crop, { x: 0.2, y: 0.3 })).toBe(true)
    expect(isInsideCrop(crop, { x: 0.1, y: 0.5 })).toBe(false)
  })

  it('starts outside the crop, or anywhere while the crop is the whole picture', () => {
    expect(startsNewCrop(crop, { x: 0.1, y: 0.5 })).toBe(true)
    expect(startsNewCrop(crop, { x: 0.5, y: 0.5 })).toBe(false)
    expect(startsNewCrop(FULL_CROP, { x: 0.5, y: 0.5 })).toBe(true)
  })

  it('is a click, not a crop, until the pointer moves far enough', () => {
    expect(drawnCrop({ x: 0.5, y: 0.5 }, { x: 0.51, y: 0.505 })).toBeNull()
  })

  it('draws the rectangle between the two points, in any direction', () => {
    expect(drawnCrop({ x: 0.1, y: 0.2 }, { x: 0.6, y: 0.7 })).toEqual({
      left: 0.1,
      top: 0.2,
      right: 0.6,
      bottom: 0.7,
    })
    expect(drawnCrop({ x: 0.6, y: 0.7 }, { x: 0.1, y: 0.2 })).toEqual({
      left: 0.1,
      top: 0.2,
      right: 0.6,
      bottom: 0.7,
    })
  })

  it('keeps a drawn crop inside the picture', () => {
    expect(drawnCrop({ x: 0.5, y: 0.5 }, { x: 1.3, y: -0.4 })).toEqual({
      left: 0.5,
      top: 0,
      right: 1,
      bottom: 0.5,
    })
  })

  it('grows a side that is too narrow the way the pointer went', () => {
    const right = drawnCrop({ x: 0.3, y: 0.2 }, { x: 0.35, y: 0.8 })
    expect(right?.left).toBeCloseTo(0.3)
    expect(right?.right).toBeCloseTo(0.3 + MIN_CROP_SHARE)
    const left = drawnCrop({ x: 0.3, y: 0.2 }, { x: 0.27, y: 0.8 })
    expect(left?.left).toBeCloseTo(0.3 - MIN_CROP_SHARE)
    expect(left?.right).toBeCloseTo(0.3)
    const atEdge = drawnCrop({ x: 0.98, y: 0.2 }, { x: 1, y: 0.8 })
    expect(atEdge?.left).toBeCloseTo(1 - MIN_CROP_SHARE)
    expect(atEdge?.right).toBeCloseTo(1)
  })
})
