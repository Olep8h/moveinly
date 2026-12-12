import { describe, expect, it } from 'vitest'
import {
  coverIoU,
  doorDirections,
  matchOpenings,
  matchRooms,
  rasterize,
  toPixels,
} from './scoring'

const square = (x: number, y: number, s: number) => [
  { x, y },
  { x: x + s, y },
  { x: x + s, y: y + s },
  { x, y: y + s },
]

describe('scoring a draft against the truth', () => {
  it('rasterizes a polygon to the cells it covers', () => {
    const cells = rasterize([square(0, 0, 10)], 20, 20, 1)
    expect(cells.reduce((n, c) => n + c, 0)).toBe(100)
  })

  it('gives 1 for the same rooms and 0 for rooms that do not meet', () => {
    expect(
      coverIoU([square(0, 0, 10)], [square(0, 0, 10)], 40, 40, 1),
    ).toBeCloseTo(1, 6)
    expect(coverIoU([square(0, 0, 10)], [square(20, 20, 10)], 40, 40, 1)).toBe(
      0,
    )
  })

  it('measures half-overlapping rooms as a third', () => {
    // 10x10 and 10x10 shifted by 5: intersection 50, union 150.
    expect(
      coverIoU(
        [square(0, 0, 10)],
        [
          [
            { x: 5, y: 0 },
            { x: 15, y: 0 },
            { x: 15, y: 10 },
            { x: 5, y: 10 },
          ],
        ],
        40,
        40,
        1,
      ),
    ).toBeCloseTo(1 / 3, 6)
  })

  it('takes nothing drawn against a truth as 0, and nothing against nothing as 1', () => {
    expect(coverIoU([], [square(0, 0, 10)], 40, 40, 1)).toBe(0)
    expect(coverIoU([], [], 40, 40, 1)).toBe(1)
  })

  it('matches each truth room to the drawn room that overlaps it most, once', () => {
    const truth = [square(0, 0, 10), square(20, 0, 10)]
    const drawn = [square(21, 0, 10), square(0, 0, 10), square(0, 30, 5)]
    const matches = matchRooms(truth, drawn, 40, 40, 1)
    expect(matches.map((m) => m.drawn)).toEqual([1, 0])
    expect(matches[0].iou).toBeCloseTo(1, 6)
    expect(matches[1].iou).toBeCloseTo(90 / 110, 6)
  })

  it('leaves a truth room unmatched when nothing overlaps it', () => {
    expect(
      matchRooms([square(0, 0, 10)], [square(20, 20, 5)], 40, 40, 1),
    ).toEqual([{ truth: 0, drawn: null, iou: 0 }])
  })

  it('turns thousandths of a page into picture pixels', () => {
    expect(toPixels({ x: 500, y: 250 }, { kind: 'pdf' }, 2000, 1000)).toEqual({
      x: 1000,
      y: 250,
    })
    expect(
      toPixels(
        { x: 7, y: 9 },
        { kind: 'picture', width: 2000, height: 1000 },
        2000,
        1000,
      ),
    ).toEqual({ x: 7, y: 9 })
  })
})

describe('matching openings', () => {
  const door = (x: number, y: number, len = 20) => ({
    type: 'door' as const,
    from: { x, y },
    to: { x: x + len, y },
  })
  const win = (x: number, y: number, len = 20) => ({
    type: 'window' as const,
    from: { x, y },
    to: { x: x + len, y },
  })

  it('finds an opening drawn at the same place, by its middle', () => {
    const r = matchOpenings([door(0, 0)], [door(3, 2)], 10)
    expect(r).toEqual({ truth: 1, drawn: 1, found: 1, foundAnyType: 1 })
  })

  it('counts a right place with the wrong type only as found in place', () => {
    expect(matchOpenings([door(0, 0)], [win(0, 0)], 10)).toEqual({
      truth: 1,
      drawn: 1,
      found: 0,
      foundAnyType: 1,
    })
  })

  it('does not take an opening too far away, nor one drawn opening twice', () => {
    expect(matchOpenings([door(0, 0)], [door(100, 0)], 10).found).toBe(0)
    expect(
      matchOpenings([door(0, 0), door(2, 0)], [door(1, 0)], 10).found,
    ).toBe(1)
  })

  it('accepts a middle within the opening’s own half length', () => {
    expect(matchOpenings([door(0, 0, 100)], [door(40, 0, 100)], 10).found).toBe(
      1,
    )
  })

  it('counts the doors that open into the right room with the hinge on the right side', () => {
    // Two rooms side by side, a door in the wall between them at x 10, y 2 to 6.
    const rooms = [square(0, 0, 10), square(10, 0, 10)]
    const truth = [
      {
        type: 'door' as const,
        from: { x: 10, y: 2 },
        to: { x: 10, y: 6 },
        leaves: 'single' as const,
        opensInto: 1,
        hingeEnd: 'start' as const,
      },
      {
        type: 'door' as const,
        from: { x: 10, y: 7 },
        to: { x: 10, y: 9 },
        leaves: 'double' as const,
        opensInto: 'outside' as const,
        hingeEnd: null,
      },
    ]
    const right = {
      type: 'door' as const,
      from: { x: 10, y: 2 },
      to: { x: 10, y: 6 },
      hinge: { x: 10, y: 2 },
      opensTo: { x: 12, y: 4 },
      sliding: false,
    }
    const wrongWay = {
      ...right,
      from: { x: 10, y: 7 },
      to: { x: 10, y: 9 },
      opensTo: { x: 8, y: 8 },
    }
    expect(doorDirections(truth, rooms, [right, wrongWay], 1)).toEqual({
      into: 2,
      intoRight: 1,
      hinge: 1,
      hingeRight: 1,
      bothRight: 1,
      sliding: 0,
    })
    const flipped = {
      ...right,
      hinge: { x: 10, y: 6 },
      opensTo: { x: 8, y: 4 },
    }
    expect(doorDirections(truth, rooms, [flipped], 1)).toMatchObject({
      intoRight: 0,
      hingeRight: 0,
      bothRight: 0,
    })
    expect(
      doorDirections(truth, rooms, [{ ...right, sliding: true }], 1),
    ).toMatchObject({ into: 0, sliding: 1 })
  })
})
