import { describe, expect, it } from 'vitest'
import { GUESS_SIZE_MM, sheetUnderlay } from './sheetUnderlay'

const sheet = { width: 2000, height: 1000 }

describe('the sheet as the plan image', () => {
  it('under a draft: at the draft scale, from the origin, locked', () => {
    expect(sheetUnderlay('img', sheet, 12, true)).toMatchObject({
      imageId: 'img',
      x: 0,
      y: 0,
      mmPerPixel: 12,
      locked: true,
    })
  })
  it('drawn by hand at a known scale: unlocked, to be traced', () => {
    expect(sheetUnderlay('img', sheet, 12, false)).toMatchObject({
      mmPerPixel: 12,
      locked: false,
    })
  })
  it("without a known scale: the guess the editor makes for a new image, never the draft's invented 10 mm a pixel, unlocked to be calibrated", () => {
    const underlay = sheetUnderlay('img', sheet, 'guess', false)
    expect(underlay.mmPerPixel).toBe(GUESS_SIZE_MM / 2000)
    expect(underlay.mmPerPixel).not.toBe(10)
    expect(underlay.locked).toBe(false)
  })
})
