import { describe, expect, it } from 'vitest'
import {
  alignedWith,
  alignmentGuides,
  centredBetweenWalls,
  clearances,
  flushToWall,
  withWallOffset,
} from './align'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createWall,
} from './factory'
import type { Item, PlanDocument } from './schema'

// A 4 x 3 m room with its inner corner at the origin.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const make = (
  at: { x: number; y: number },
  size = { width: 2000, depth: 900 },
  rotation = 0,
): Item =>
  createItem({
    kind: 'sofa',
    name: 'Sofa',
    ...at,
    ...size,
    height: 800,
    color: '#fbc1b8',
    rotation,
  })
const sofa = make({ x: 1500, y: 1000 })
const plan = (...items: Item[]): PlanDocument => ({
  ...createEmptyPlan(),
  rooms: [room],
  items,
})

describe('clearances', () => {
  it('measures from each side of an item to the wall it faces', () => {
    expect(clearances(plan(sofa), sofa)).toEqual({
      left: { distance: 500, at: 0 },
      right: { distance: 1500, at: 4000 },
      top: { distance: 550, at: 0 },
      bottom: { distance: 1550, at: 3000 },
    })
  })

  it('measures a turned item by the space it takes up', () => {
    const turned = make({ x: 1500, y: 1500 }, { width: 2000, depth: 900 }, 90)
    expect(clearances(plan(turned), turned)).toMatchObject({
      left: { distance: 1050 },
      top: { distance: 500 },
    })
  })

  it('stops at a partition that stands in the way', () => {
    const wall = createWall({ a: { x: 3000, y: 0 }, b: { x: 3000, y: 3000 } })
    const withWall = { ...plan(sofa), walls: [wall] }
    // The partition is 100 mm thick: its near face is at 2950.
    expect(clearances(withWall, sofa).right).toEqual({
      distance: 450,
      at: 2950,
    })
  })

  it('an item partly in a wall is against the face it has crossed', () => {
    // 50 mm into the left wall, whose outer face is at -150.
    const into = make({ x: 950, y: 1000 })
    expect(clearances(plan(into), into).left).toEqual({ distance: 0, at: 0 })
    expect(flushToWall(plan(into), into, 'left')).toEqual({ x: 1000, y: 1000 })
    expect(centredBetweenWalls(plan(into), into, 'x')).toEqual({
      x: 2000,
      y: 1000,
    })
    expect(withWallOffset(plan(into), into, 'left', 300)).toEqual({
      x: 1300,
      y: 1000,
    })
  })

  it('has nothing to measure to where there is no wall', () => {
    // Outside the room, level with it: only the outer face of its right wall is in the way.
    const outside = make({ x: 9000, y: 1500 })
    expect(clearances(plan(outside), outside)).toEqual({
      left: { distance: 3850, at: 4150 },
      right: null,
      top: null,
      bottom: null,
    })
    const nowhere = { ...createEmptyPlan(), items: [sofa] }
    expect(clearances(nowhere, sofa)).toEqual({
      left: null,
      right: null,
      top: null,
      bottom: null,
    })
  })
})

describe('placing an item by the walls', () => {
  it('centres it between the walls on either side', () => {
    expect(centredBetweenWalls(plan(sofa), sofa, 'x')).toEqual({
      x: 2000,
      y: 1000,
    })
    expect(centredBetweenWalls(plan(sofa), sofa, 'y')).toEqual({
      x: 1500,
      y: 1500,
    })
    const outside = make({ x: 9000, y: 9000 })
    expect(centredBetweenWalls(plan(outside), outside, 'x')).toBeNull()
  })

  it('pushes it against a wall', () => {
    expect(flushToWall(plan(sofa), sofa, 'left')).toEqual({ x: 1000, y: 1000 })
    expect(flushToWall(plan(sofa), sofa, 'right')).toEqual({ x: 3000, y: 1000 })
    expect(flushToWall(plan(sofa), sofa, 'top')).toEqual({ x: 1500, y: 450 })
    expect(flushToWall(plan(sofa), sofa, 'bottom')).toEqual({
      x: 1500,
      y: 2550,
    })
  })

  it('puts it at an exact distance from a wall', () => {
    expect(withWallOffset(plan(sofa), sofa, 'left', 300)).toEqual({
      x: 1300,
      y: 1000,
    })
    expect(withWallOffset(plan(sofa), sofa, 'bottom', 100)).toEqual({
      x: 1500,
      y: 2450,
    })
    expect(withWallOffset(plan(sofa), sofa, 'left', -1)).toBeNull()
    expect(withWallOffset(plan(sofa), sofa, 'left', 12.5)).toBeNull()
  })
})

describe('alignedWith', () => {
  const chest = make({ x: 3000, y: 2500 }, { width: 800, depth: 400 })
  it('lines an item up with a side or the middle of another', () => {
    expect(alignedWith(sofa, chest, 'left')).toEqual({ x: 3600, y: 1000 })
    expect(alignedWith(sofa, chest, 'right')).toEqual({ x: 2400, y: 1000 })
    expect(alignedWith(sofa, chest, 'centre-x')).toEqual({ x: 3000, y: 1000 })
    expect(alignedWith(sofa, chest, 'top')).toEqual({ x: 1500, y: 2750 })
    expect(alignedWith(sofa, chest, 'bottom')).toEqual({ x: 1500, y: 2250 })
    expect(alignedWith(sofa, chest, 'centre-y')).toEqual({ x: 1500, y: 2500 })
  })
})

describe('alignmentGuides', () => {
  it('says when an item is in the middle between two walls', () => {
    const centred = make({ x: 2000, y: 1000 })
    expect(alignmentGuides(plan(centred), centred)).toEqual([
      { axis: 'x', at: 2000, kind: 'between-walls' },
    ])
    const both = make({ x: 2000, y: 1500 })
    expect(
      alignmentGuides(plan(both), both)
        .map((guide) => guide.axis)
        .sort(),
    ).toEqual(['x', 'y'])
  })

  it('says when it lines up with a side or the middle of another item', () => {
    const chest = make({ x: 900, y: 2500 }, { width: 800, depth: 400 })
    // The left sides of the sofa (500) and of the chest (500) are on one line.
    expect(alignmentGuides(plan(sofa, chest), sofa)).toEqual([
      { axis: 'x', at: 500, kind: 'item' },
    ])
    const centred = { ...chest, x: 1500 }
    expect(alignmentGuides(plan(sofa, centred), sofa)).toEqual([
      { axis: 'x', at: 1500, kind: 'item' },
    ])
    expect(alignmentGuides(plan(sofa, { ...chest, x: 947 }), sofa)).toEqual([])
  })
})
