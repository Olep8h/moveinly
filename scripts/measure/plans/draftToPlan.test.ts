import { describe, expect, it } from 'vitest'
import { draftToPlan, tidyContour } from './draftToPlan'
import type { Draft } from './draft'

const frame = { kind: 'picture' as const, width: 1000, height: 1000 }
const square = (x: number, y: number, s: number) => [
  { x, y },
  { x: x + s, y },
  { x: x + s, y: y + s },
  { x, y: y + s },
]
const draftOf = (
  contours: { x: number; y: number }[][],
  mmPerPixel: number | null = 10,
): Draft => ({
  labels: [],
  kind: 'floor-plan',
  levelsOnSheet: 1,
  warnings: [],
  outline: null,
  scale: {
    mmPerPixel,
    source: mmPerPixel ? 'dimension' : 'none',
    evidence: '',
    readings: [],
  },
  rooms: contours.map((contour, i) => ({
    id: null,
    name: `R${i}`,
    kind: 'room',
    labelledArea: null,
    contour,
  })),
  openings: [],
})

describe('tidying a contour', () => {
  it('drops repeated points, a closing repeat and points on a straight line', () => {
    expect(
      tidyContour([
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 50, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
        { x: 0, y: 0 },
      ]),
    ).toEqual(square(0, 0, 100))
  })
})

describe('a draft as a plan', () => {
  it('is valid when its rooms are simple and apart, in millimetres by its scale', () => {
    const result = draftToPlan(
      draftOf([square(0, 0, 100), square(120, 0, 100)]),
      frame,
      1000,
      1000,
    )
    expect(result.valid).toBe(true)
    expect(result.plan?.rooms[1]?.points[0]).toMatchObject({ x: 1200, y: 0 })
  })

  it('takes 10 mm a pixel when the draft has no scale', () => {
    expect(
      draftToPlan(draftOf([square(0, 0, 100)], null), frame, 1000, 1000).plan
        ?.rooms[0]?.points[1],
    ).toMatchObject({ x: 1000 })
  })

  it('is not valid when two rooms overlap by more than the tolerance', () => {
    expect(
      draftToPlan(
        draftOf([square(0, 0, 100), square(50, 0, 100)]),
        frame,
        1000,
        1000,
      ),
    ).toMatchObject({ valid: false, problem: 'overlap' })
  })

  it('lets rooms touch, or overlap by a sliver', () => {
    expect(
      draftToPlan(
        draftOf([square(0, 0, 100), square(98, 0, 100)]),
        frame,
        1000,
        1000,
      ).valid,
    ).toBe(true)
  })

  it('is not valid with a crossing contour or with no room', () => {
    const bow = [
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
    ]
    expect(draftToPlan(draftOf([bow]), frame, 1000, 1000)).toMatchObject({
      valid: false,
      problem: 'not-simple',
    })
    expect(draftToPlan(draftOf([]), frame, 1000, 1000)).toMatchObject({
      valid: false,
      problem: 'no-rooms',
    })
  })
})
