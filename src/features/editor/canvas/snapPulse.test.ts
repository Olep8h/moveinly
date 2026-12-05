import { describe, expect, it } from 'vitest'
import { caughtSides, newlyCaught } from './snapPulse'

const box = { minX: 100, maxX: 300, minY: 50, maxY: 150 }
const none = { x: false, y: false }

describe('newlyCaught (A3)', () => {
  it('is the axes the drag has just caught, not those it held already', () => {
    expect(newlyCaught(none, { x: true, y: false })).toEqual({
      x: true,
      y: false,
    })
    expect(newlyCaught({ x: true, y: false }, { x: true, y: true })).toEqual({
      x: false,
      y: true,
    })
    expect(newlyCaught({ x: true, y: true }, none)).toEqual(none)
  })
})

describe('caughtSides (A3)', () => {
  it('gives the side of the box on a target line, along the box', () => {
    expect(
      caughtSides(box, { xs: [300], ys: [] }, { x: true, y: false }),
    ).toEqual([
      [
        { x: 300, y: 50 },
        { x: 300, y: 150 },
      ],
    ])
    expect(
      caughtSides(box, { xs: [], ys: [50] }, { x: false, y: true }),
    ).toEqual([
      [
        { x: 100, y: 50 },
        { x: 300, y: 50 },
      ],
    ])
  })

  it('gives both sides when both are on lines, and none for an axis not just caught', () => {
    expect(
      caughtSides(box, { xs: [100, 300], ys: [50] }, { x: true, y: false }),
    ).toHaveLength(2)
    expect(caughtSides(box, { xs: [300], ys: [50] }, none)).toEqual([])
  })

  it('takes a line within half a millimetre', () => {
    expect(
      caughtSides(box, { xs: [300.4], ys: [] }, { x: true, y: false }),
    ).toHaveLength(1)
    expect(
      caughtSides(box, { xs: [301], ys: [] }, { x: true, y: false }),
    ).toEqual([])
  })
})
