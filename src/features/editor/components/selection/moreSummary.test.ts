import { describe, expect, it } from 'vitest'
import { moreSummary } from './moreSummary'

const PLAIN = {
  shape: { kind: 'rect' },
  elevation: 0,
} as const

describe('what the folded "More" says about an item', () => {
  it('says nothing for an ordinary item on the floor', () => {
    expect(moreSummary(PLAIN)).toEqual([])
    expect(
      moreSummary({ ...PLAIN, clearanceUnder: 0, ignoreOverlap: false }),
    ).toEqual([])
  })

  it('names every field under it that is not as usual, in the order of the fields', () => {
    expect(
      moreSummary({
        shape: { kind: 'ellipse' },
        elevation: 750,
        clearanceUnder: 200,
        ignoreOverlap: true,
      }),
    ).toEqual([
      { kind: 'shape', shape: 'ellipse' },
      { kind: 'elevation', mm: 750 },
      { kind: 'clearance', mm: 200 },
      { kind: 'ignore-overlap' },
    ])
  })

  it('leaves out a corner or U shape: its cut stands by the sizes, outside "More"', () => {
    expect(moreSummary({ ...PLAIN, shape: { kind: 'l' } })).toEqual([])
    expect(moreSummary({ ...PLAIN, shape: { kind: 'u' } })).toEqual([])
  })
})
