import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from '#/domain'
import { middleSnap } from './alignSnap'
import type { Item, PlanDocument } from '#/domain'

// A 4 x 3 m room with its inner corner at the origin.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const make = (x: number, y: number, width = 2000, depth = 900): Item =>
  createItem({
    kind: 'sofa',
    name: 'Sofa',
    x,
    y,
    width,
    depth,
    height: 800,
    color: '#fbc1b8',
  })
const plan = (...items: Item[]): PlanDocument => ({
  ...createEmptyPlan(),
  rooms: [room],
  items,
})

describe('middleSnap', () => {
  it('pulls an item to the middle between the walls when it is close', () => {
    const sofa = make(1950, 1000)
    expect(middleSnap(plan(sofa), sofa, 80)).toEqual({ x: 50, y: 0 })
    const near = make(2030, 1540)
    expect(middleSnap(plan(near), near, 80)).toEqual({ x: -30, y: -40 })
  })

  it('leaves an item that is far from any middle where it is', () => {
    const sofa = make(1500, 1000)
    expect(middleSnap(plan(sofa), sofa, 80)).toEqual({ x: 0, y: 0 })
    const outside = make(9000, 9000)
    expect(middleSnap(plan(outside), outside, 80)).toEqual({ x: 0, y: 0 })
  })

  it('pulls it to the middle of another piece, the nearer of the two pulls', () => {
    const chest = make(1300, 2500, 800, 400)
    const sofa = make(1340, 1000)
    expect(middleSnap(plan(sofa, chest), sofa, 80)).toEqual({ x: -40, y: 0 })
    // Both the room's middle (2000) and the chest's (1960) are in reach: the chest is nearer.
    const other = { ...chest, x: 1960 }
    const between = make(1975, 1000)
    expect(middleSnap(plan(between, other), between, 80)).toEqual({
      x: -15,
      y: 0,
    })
  })
})
