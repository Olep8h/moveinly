import { describe, expect, it } from 'vitest'
import { EXAMPLES, ROOM_SIZES, largestIn } from './fitNumbers'

describe('the largest piece a room takes, in centimetres', () => {
  it('is the table the owner checked (2026-12-17)', () => {
    expect(ROOM_SIZES.map((room) => [room, largestIn(room)])).toEqual([
      [240, { bed: 120, table: 90, sofa: 120, withCoffeeTable: false }],
      [270, { bed: 150, table: 120, sofa: 150, withCoffeeTable: false }],
      [300, { bed: 180, table: 150, sofa: 80, withCoffeeTable: true }],
      [330, { bed: 'widest', table: 180, sofa: 110, withCoffeeTable: true }],
      [360, { bed: 'widest', table: 210, sofa: 140, withCoffeeTable: true }],
    ])
  })

  it('holds what the questions say of a dining room of 3 by 3.5 m', () => {
    expect(largestIn(300).table).toBe(150)
    expect(largestIn(350).table).toBe(200)
  })
})

it('the worked examples add up', () => {
  expect(EXAMPLES).toEqual({
    sofa: { depth: 95, total: 315, withoutCoffeeTable: 215 },
    bed: { width: 170, total: 290 },
    table: { depth: 90, total: 240, againstWall: 165 },
  })
})
