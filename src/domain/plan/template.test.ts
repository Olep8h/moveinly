import { describe, expect, it } from 'vitest'
import { polygonArea } from '../geometry/polygon'
import { planSchema } from './schema'
import {
  LAYOUTS,
  MAX_FLAT_AREA_M2,
  MIN_FLAT_AREA_M2,
  MIN_FLAT_SIDE,
  flatSides,
  flatWidthRange,
  parseFlatArea,
  roomsOfLayout,
  templatePlan,
} from './template'

describe('the sides of a flat of a known area', () => {
  it('are 4 : 3 when no width is given', () => {
    const { width, depth } = flatSides(54)
    expect(width / depth).toBeCloseTo(4 / 3, 2)
  })
  it('keep the area to what one sees (two places), at every width', () => {
    for (const area of [15, 33.3, 54, 120.55, 300]) {
      const { min, max } = flatWidthRange(area)
      for (const width of [undefined, min, (min + max) / 2, max]) {
        const sides = flatSides(area, width)
        expect((sides.width * sides.depth) / 1e6).toBeCloseTo(area, 1)
        expect(Number.isInteger(sides.width)).toBe(true)
        expect(Number.isInteger(sides.depth)).toBe(true)
        expect(sides.depth).toBeGreaterThanOrEqual(MIN_FLAT_SIDE - 1)
      }
    }
  })
  it('take the width given, held within what leaves a flat', () => {
    expect(flatSides(60, 10_000)).toEqual({ width: 10_000, depth: 6000 })
    expect(flatSides(60, 500).width).toBe(MIN_FLAT_SIDE)
    expect(flatSides(60, 90_000).depth).toBe(MIN_FLAT_SIDE)
  })
})

describe('an area as people write it', () => {
  it('takes a comma, a point and the unit', () => {
    expect(parseFlatArea('54')).toBe(54)
    expect(parseFlatArea(' 54,5 ')).toBe(54.5)
    expect(parseFlatArea('54.25 m²')).toBe(54.25)
    expect(parseFlatArea('54 m2')).toBe(54)
  })
  it('is null for anything else, and out of 15 to 300', () => {
    for (const text of ['', 'abc', '2+kk', '-54', '1 000', '14.9', '301'])
      expect(parseFlatArea(text)).toBeNull()
    expect(parseFlatArea(String(MIN_FLAT_AREA_M2))).toBe(15)
    expect(parseFlatArea(String(MAX_FLAT_AREA_M2))).toBe(300)
  })
})

describe('the rooms a layout implies', () => {
  it('one room with a kitchen corner, a bathroom and a hall', () => {
    expect(roomsOfLayout('1+kk')).toEqual([
      'living-kitchen',
      'bathroom',
      'hall',
    ])
  })
  it('a kitchen of its own for n+1, and a bedroom for every further room', () => {
    expect(roomsOfLayout('3+1')).toEqual([
      'living',
      'kitchen',
      'bedroom',
      'bedroom',
      'bathroom',
      'hall',
    ])
    expect(roomsOfLayout('2+kk')).toEqual([
      'living-kitchen',
      'bedroom',
      'bathroom',
      'hall',
    ])
  })
  it('none for another layout', () => {
    expect(roomsOfLayout('other')).toEqual([])
    expect(LAYOUTS).toContain('other')
  })
})

describe('the plan made from them', () => {
  it('is one room of that area with the ceiling, a valid plan', () => {
    const plan = templatePlan({ areaM2: 54, ceilingHeight: 2700, name: 'Flat' })
    expect(planSchema.parse(plan)).toEqual(plan)
    expect(plan.ceilingHeight).toBe(2700)
    expect(plan.rooms).toHaveLength(1)
    expect(plan.rooms[0].name).toBe('Flat')
    expect(polygonArea(plan.rooms[0].points) / 1e6).toBeCloseTo(54, 1)
    expect(plan.walls).toEqual([])
  })
})
