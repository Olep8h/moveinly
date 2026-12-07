import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom } from '#/domain'
import { GUESS_SIZE_MM, sheetUnderlay } from './sheetUnderlay'

const sheet = { width: 2000, height: 1000 }
/** A 3 x 2 m room 6 m from the sheet's left edge, at 12 mm a pixel (the sheet is 24 x 12 m). */
const draft = {
  ...createEmptyPlan(),
  wallThickness: 100,
  rooms: [createRectRoom({ x: 6000, y: 3000, width: 3000, depth: 2000 })],
}

describe('the sheet as the plan image', () => {
  it('under a draft: at the draft scale, from the origin, locked', () => {
    expect(sheetUnderlay('img', sheet, 12, draft)).toMatchObject({
      imageId: 'img',
      x: 0,
      y: 0,
      mmPerPixel: 12,
      locked: true,
    })
  })
  it("under a draft: cut down to the draft's rooms with a metre around them", () => {
    // The room with its walls spans 5.9-9.1 m by 2.9-5.1 m; a metre more on each side.
    expect(sheetUnderlay('img', sheet, 12, draft).crop).toEqual({
      x: 408,
      y: 158,
      width: 434,
      height: 351,
    })
  })
  it('drawn by hand: the whole sheet', () => {
    expect(sheetUnderlay('img', sheet, 12, null)).not.toHaveProperty('crop')
    expect(sheetUnderlay('img', sheet, 'guess', null)).not.toHaveProperty(
      'crop',
    )
  })
  it('drawn by hand at a known scale: unlocked, to be traced', () => {
    expect(sheetUnderlay('img', sheet, 12, null)).toMatchObject({
      mmPerPixel: 12,
      locked: false,
    })
  })
  it("without a known scale: the guess the editor makes for a new image, never the draft's invented 10 mm a pixel, unlocked to be calibrated", () => {
    const underlay = sheetUnderlay('img', sheet, 'guess', null)
    expect(underlay.mmPerPixel).toBe(GUESS_SIZE_MM / 2000)
    expect(underlay.mmPerPixel).not.toBe(10)
    expect(underlay.locked).toBe(false)
  })
})
