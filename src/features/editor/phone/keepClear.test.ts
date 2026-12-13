import { describe, expect, it } from 'vitest'
import {
  PHONE_CLEAR_MARGIN_PX,
  PHONE_HINT_PX,
  freeBeside,
  panToKeepClear,
  panToMiddle,
  phoneFree,
  sheetPlacement,
} from './keepClear'

const free = { x: 0, y: 0, width: 360, height: 400 }

describe('panToKeepClear', () => {
  it('does nothing for a piece already in the free part', () => {
    expect(
      panToKeepClear({ x: 100, y: 100, width: 50, height: 50 }, free),
    ).toEqual({ dx: 0, dy: 0 })
  })

  it('brings a piece under the sheet up above it, with a margin', () => {
    expect(
      panToKeepClear({ x: 100, y: 450, width: 60, height: 40 }, free),
    ).toEqual({ dx: 0, dy: 400 - 16 - 490 })
  })

  it('brings a piece off the left edge in', () => {
    expect(
      panToKeepClear({ x: -30, y: 100, width: 60, height: 40 }, free),
    ).toEqual({ dx: 46, dy: 0 })
  })

  it('centres a piece larger than the free part', () => {
    const { dx, dy } = panToKeepClear(
      { x: 0, y: 100, width: 500, height: 100 },
      free,
    )
    expect(dx).toBe(180 - 250)
    expect(dy).toBe(0)
  })

  it('needs no margin where there is no room for it', () => {
    expect(
      panToKeepClear({ x: 10, y: 100, width: 350, height: 10 }, free),
    ).toEqual({ dx: -5, dy: 0 })
  })

  it('does nothing when nothing is free', () => {
    expect(
      panToKeepClear(
        { x: 0, y: 500, width: 10, height: 10 },
        { x: 0, y: 0, width: 360, height: 0 },
      ),
    ).toEqual({ dx: 0, dy: 0 })
  })
})

describe('freeBeside', () => {
  it('leaves the part above a sheet at the bottom', () => {
    expect(
      freeBeside(
        { width: 360, height: 600 },
        { placement: 'bottom', size: 250 },
      ),
    ).toEqual({ x: 0, y: 0, width: 360, height: 350 })
  })

  it('leaves the part left of a sheet at the side', () => {
    expect(
      freeBeside({ width: 844, height: 300 }, { placement: 'side', size: 320 }),
    ).toEqual({ x: 0, y: 0, width: 524, height: 300 })
  })
})

describe('sheetPlacement', () => {
  it('docks at the bottom in portrait, at the side in landscape', () => {
    expect(sheetPlacement({ width: 360, height: 600 })).toBe('bottom')
    expect(sheetPlacement({ width: 844, height: 300 })).toBe('side')
  })
})

describe('panToMiddle', () => {
  const margin = PHONE_CLEAR_MARGIN_PX

  it('leaves a piece that stands clear of the edges where it is', () => {
    const piece = { x: 150, y: 180, width: 50, height: 40 }
    expect(panToMiddle(piece, free, margin)).toEqual({ dx: 0, dy: 0 })
  })

  it('brings a piece at the edge of the sheet to the middle of the free part', () => {
    // 10 px above the sheet: in sight, but with nothing around it.
    const piece = { x: 150, y: 350, width: 50, height: 40 }
    expect(panToMiddle(piece, free, margin)).toEqual({ dx: 0, dy: 200 - 370 })
  })

  it('moves sideways only as far as it must', () => {
    const piece = { x: 10, y: 180, width: 50, height: 40 }
    expect(panToMiddle(piece, free, margin)).toEqual({ dx: 46, dy: 0 })
  })
})

describe('phoneFree', () => {
  it('leaves the line of guidance out, as well as the sheet', () => {
    expect(
      phoneFree(
        { width: 375, height: 560 },
        { placement: 'bottom', size: 240 },
      ),
    ).toEqual({
      x: 0,
      y: PHONE_HINT_PX,
      width: 375,
      height: 560 - 240 - PHONE_HINT_PX,
    })
  })
})
