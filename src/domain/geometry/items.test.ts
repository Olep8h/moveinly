import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom, createWall } from '../plan/factory'
import {
  collidingItemIds,
  convexPolygonsOverlap,
  findItemAt,
  itemPolygon,
  normalizeRotation,
  resizeFootprint,
} from './items'
import type { Item } from '../plan/schema'

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item',
    name: 'Box',
    kind: 'generic',
    x: 1000,
    y: 1000,
    rotation: 0,
    width: 2000,
    depth: 1000,
    height: 800,
    elevation: 0,
    color: '#cccccc',
    ...overrides,
  }
}

function rounded(points: ReadonlyArray<{ x: number; y: number }>) {
  return points.map((p) => ({ x: Math.round(p.x) + 0, y: Math.round(p.y) + 0 }))
}

describe('normalizeRotation', () => {
  it.each([
    [0, 0],
    [360, 0],
    [-90, 270],
    [725, 5],
    [-0, 0],
  ])('brings %d into [0, 360): %d', (input, expected) => {
    expect(normalizeRotation(input)).toBe(expected)
  })
})

describe('itemPolygon', () => {
  it('is the footprint around the centre: back left, back right, front right, front left', () => {
    expect(itemPolygon(item())).toEqual([
      { x: 0, y: 500 },
      { x: 2000, y: 500 },
      { x: 2000, y: 1500 },
      { x: 0, y: 1500 },
    ])
  })

  it('turns clockwise on screen', () => {
    // A quarter turn: the back edge, which was on top, is now on the right.
    expect(rounded(itemPolygon(item({ rotation: 90 })))).toEqual([
      { x: 1500, y: 0 },
      { x: 1500, y: 2000 },
      { x: 500, y: 2000 },
      { x: 500, y: 0 },
    ])
  })
})

describe('convexPolygonsOverlap', () => {
  const square = itemPolygon(item({ width: 1000 }))

  it('is true for shapes that share an area', () => {
    expect(
      convexPolygonsOverlap(
        square,
        itemPolygon(item({ x: 1800, width: 1000 })),
      ),
    ).toBe(true)
  })

  it('is false for shapes that only touch', () => {
    expect(
      convexPolygonsOverlap(
        square,
        itemPolygon(item({ x: 2000, width: 1000 })),
      ),
    ).toBe(false)
  })

  it('sees past bounding boxes for turned shapes', () => {
    // A diamond next to the corner of the square: their bounding boxes overlap, the shapes do not.
    const diamond = itemPolygon(
      item({ x: 2100, y: 2100, width: 1000, rotation: 45 }),
    )
    expect(convexPolygonsOverlap(square, diamond)).toBe(false)
    expect(
      convexPolygonsOverlap(
        square,
        itemPolygon(item({ x: 1800, y: 1800, width: 1000, rotation: 45 })),
      ),
    ).toBe(true)
  })

  it('is false for a shape without area', () => {
    expect(convexPolygonsOverlap(square, [])).toBe(false)
  })
})

describe('findItemAt', () => {
  const items = [
    item({ id: 'under' }),
    item({ id: 'over', x: 1500, width: 1000 }),
  ]

  it('finds the item under a point, the one drawn last first', () => {
    expect(findItemAt(items, { x: 200, y: 1000 })?.id).toBe('under')
    expect(findItemAt(items, { x: 1500, y: 1000 })?.id).toBe('over')
    expect(findItemAt(items, { x: 5000, y: 1000 })).toBeNull()
  })

  it('follows the rotation', () => {
    const turned = [item({ rotation: 90 })]
    expect(findItemAt(turned, { x: 1900, y: 1000 })).toBeNull()
    expect(findItemAt(turned, { x: 1000, y: 1900 })?.id).toBe('item')
  })
})

describe('collidingItemIds', () => {
  const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
  const plan = { ...createEmptyPlan(), rooms: [room] }
  const ids = (items: Item[], extra = {}) => [
    ...collidingItemIds({ ...plan, ...extra, items }),
  ]

  it('is empty for items that stand apart, or flush against a wall', () => {
    expect(
      ids([
        item({ id: 'a', x: 1000, y: 500 }),
        item({ id: 'b', x: 1000, y: 1500 }),
      ]),
    ).toEqual([])
  })

  it('reports both items that overlap', () => {
    expect(
      ids([
        item({ id: 'a', x: 1000, y: 500 }),
        item({ id: 'b', x: 1500, y: 1000 }),
        item({ id: 'c', x: 3000, y: 2400, width: 500 }),
      ]),
    ).toEqual(['a', 'b'])
  })

  it('lets an item hang above another one', () => {
    const sofa = item({ id: 'sofa', height: 800 })
    const shelf = item({ id: 'shelf', elevation: 1500, height: 300 })
    expect(ids([sofa, shelf])).toEqual([])
    expect(ids([sofa, { ...shelf, elevation: 700 }])).toEqual(['sofa', 'shelf'])
  })

  it('lets furniture stand on a rug', () => {
    const rug = item({ id: 'rug', height: 20 })
    expect(ids([rug, item({ id: 'table', width: 800 })])).toEqual([])
  })

  it('treats a thin shelf up on the wall as a thing, not as a rug', () => {
    const sofa = item({ id: 'sofa', height: 800 })
    const shelf = item({ id: 'shelf', elevation: 500, height: 30 })
    expect(ids([sofa, shelf])).toEqual(['sofa', 'shelf'])
  })

  it('reports an item that sticks into a wall of a room', () => {
    expect(ids([item({ id: 'a', x: 950, y: 500 })])).toEqual(['a'])
  })

  it('reports an item that crosses a free wall', () => {
    const wall = createWall({ a: { x: 2500, y: 0 }, b: { x: 2500, y: 3000 } })
    expect(
      ids(
        [
          item({ id: 'a', x: 1000, y: 500 }),
          item({ id: 'b', x: 2450, y: 2000, width: 1000 }),
        ],
        { walls: [wall] },
      ),
    ).toEqual(['b'])
  })
})

describe('resizeFootprint', () => {
  // Centre (1000, 1000), 2000 wide and 1000 deep: x 0..2000, y 500..1500.
  const box = item()
  const options = { min: 10, max: 10_000, step: 10 }

  it('drags one side and keeps the opposite one where it is', () => {
    expect(
      resizeFootprint(box, { x: 1, y: 0 }, { x: 2600, y: 9999 }, options),
    ).toEqual({ x: 1300, y: 1000, width: 2600, depth: 1000 })
    expect(
      resizeFootprint(box, { x: 0, y: -1 }, { x: 0, y: 300 }, options),
    ).toEqual({ x: 1000, y: 900, width: 2000, depth: 1200 })
  })

  it('drags a corner and keeps the opposite corner where it is', () => {
    expect(
      resizeFootprint(box, { x: -1, y: 1 }, { x: -400, y: 2000 }, options),
    ).toEqual({ x: 800, y: 1250, width: 2400, depth: 1500 })
  })

  it('rounds the size to the step', () => {
    expect(
      resizeFootprint(box, { x: 1, y: 0 }, { x: 2604, y: 1000 }, options).width,
    ).toBe(2600)
    expect(
      resizeFootprint(
        box,
        { x: 1, y: 0 },
        { x: 2604, y: 1000 },
        { ...options, step: 1 },
      ).width,
    ).toBe(2604)
  })

  it('stops at the smallest and the largest size instead of flipping over', () => {
    expect(
      resizeFootprint(box, { x: 1, y: 0 }, { x: -500, y: 1000 }, options),
    ).toMatchObject({ width: 10, x: 5 })
    expect(
      resizeFootprint(box, { x: 1, y: 0 }, { x: 99_000, y: 1000 }, options)
        .width,
    ).toBe(10_000)
  })

  it('keeps the opposite side within a millimetre at any angle', () => {
    // Callers resize from the footprint the drag started with, so rounding cannot add up.
    const turned = item({ rotation: 30 })
    const [, , , frontLeft] = itemPolygon(turned)
    const resized = resizeFootprint(
      turned,
      { x: 1, y: 0 },
      { x: 3333, y: 2222 },
      options,
    )
    const [, , , after] = itemPolygon({ ...turned, ...resized })
    expect(
      Math.hypot(after.x - frontLeft.x, after.y - frontLeft.y),
    ).toBeLessThan(1)
  })

  it('works along the turned sides of a rotated item', () => {
    // A quarter turn: the item now spans x 500..1500 and y 0..2000, and its right side is at the bottom.
    const turned = item({ rotation: 90 })
    const resized = resizeFootprint(
      turned,
      { x: 1, y: 0 },
      { x: 1000, y: 2400 },
      options,
    )
    expect(resized.width).toBe(2400)
    expect(resized.depth).toBe(1000)
    expect(resized.x).toBe(1000)
    expect(resized.y).toBe(1200)
  })
})
