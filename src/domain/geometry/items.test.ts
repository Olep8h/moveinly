import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createRectRoom,
  createStructure,
  createWall,
} from '../plan/factory'
import {
  collidingItemIds,
  convexPolygonsOverlap,
  findItemAt,
  footprintContainsPoint,
  footprintOutline,
  footprintParts,
  itemPolygon,
  normalizeRotation,
  resizeFootprint,
} from './items'
import { doorBlockingItemIds } from '../plan/clearance'
import { createOpening, openingHostLine } from '../plan/openings'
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
    shape: { kind: 'rect' },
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

describe('shapes', () => {
  // The 2000 x 1000 box around (1000, 1000): x 0..2000, y 500..1500. The back is the top edge.
  const ellipse = item({ shape: { kind: 'ellipse' } })
  const corner = item({
    shape: { kind: 'l', cutWidth: 1200, cutDepth: 600, cutSide: 'right' },
  })

  it('outlines a rectangle by its corners', () => {
    expect(footprintOutline(item())).toEqual(itemPolygon(item()))
  })

  it('outlines an ellipse inside the box', () => {
    const outline = footprintOutline(ellipse)
    expect(outline.length).toBeGreaterThanOrEqual(24)
    for (const point of outline) {
      const nx = (point.x - 1000) / 1000
      const ny = (point.y - 1000) / 500
      expect(nx * nx + ny * ny).toBeCloseTo(1)
    }
  })

  it('outlines an L with the notch at the front, on the given side', () => {
    expect(rounded(footprintOutline(corner))).toEqual([
      { x: 0, y: 500 },
      { x: 2000, y: 500 },
      // The right arm is 400 deep: the notch takes the front 600 of the right 1200.
      { x: 2000, y: 900 },
      { x: 800, y: 900 },
      { x: 800, y: 1500 },
      { x: 0, y: 1500 },
    ])
    const left = item({
      shape: { kind: 'l', cutWidth: 1200, cutDepth: 600, cutSide: 'left' },
    })
    expect(rounded(footprintOutline(left))).toEqual([
      { x: 0, y: 500 },
      { x: 2000, y: 500 },
      { x: 2000, y: 1500 },
      { x: 1200, y: 1500 },
      { x: 1200, y: 900 },
      { x: 0, y: 900 },
    ])
  })

  it('turns the shape with the item', () => {
    const turned = footprintOutline({ ...corner, rotation: 180 })
    // Half a turn around the centre maps (x, y) to (2000 - x, 2000 - y).
    expect(rounded(turned)[3]).toEqual({ x: 1200, y: 1100 })
  })

  it('splits an L into two rectangles that cover it without overlapping', () => {
    const parts = footprintParts(corner)
    expect(parts).toHaveLength(2)
    expect(convexPolygonsOverlap(parts[0], parts[1])).toBe(false)
  })

  it('knows whether a point is on the shape, not just in its box', () => {
    // The corner of the box is outside the ellipse; the notch is outside the L.
    expect(footprintContainsPoint(ellipse, { x: 60, y: 540 })).toBe(false)
    expect(footprintContainsPoint(ellipse, { x: 1000, y: 540 })).toBe(true)
    expect(footprintContainsPoint(corner, { x: 1500, y: 1300 })).toBe(false)
    expect(footprintContainsPoint(corner, { x: 400, y: 1300 })).toBe(true)
    expect(findItemAt([corner], { x: 1500, y: 1300 })).toBeNull()
  })

  it('lets a chair stand in the notch of a corner sofa', () => {
    const plan = { ...createEmptyPlan(), items: [] as Item[] }
    const chair = item({
      id: 'chair',
      x: 1500,
      y: 1250,
      width: 400,
      depth: 400,
    })
    expect([
      ...collidingItemIds({
        ...plan,
        items: [{ ...corner, id: 'sofa' }, chair],
      }),
    ]).toEqual([])
    expect([
      ...collidingItemIds({
        ...plan,
        items: [
          { ...corner, id: 'sofa' },
          { ...chair, x: 600 },
        ],
      }),
    ]).toEqual(['sofa', 'chair'])
  })

  it('lets a box stand beside a round table, in the corner of its box', () => {
    const table = item({ id: 'table', width: 1000, shape: { kind: 'ellipse' } })
    // The table is a circle of radius 500 around (1000, 1000).
    const box = item({ id: 'box', x: 1480, y: 1480, width: 200, depth: 200 })
    const plan = { ...createEmptyPlan(), items: [table, box] }
    expect([...collidingItemIds(plan)]).toEqual([])
    expect([
      ...collidingItemIds({
        ...plan,
        items: [table, { ...box, x: 1300, y: 1300 }],
      }),
    ]).toEqual(['table', 'box'])
  })

  it('reports furniture that overlaps a column', () => {
    const column = createStructure({ x: 1900, y: 1000, width: 400, depth: 400 })
    const plan = { ...createEmptyPlan(), structures: [column] }
    expect([...collidingItemIds({ ...plan, items: [item()] })]).toEqual([
      'item',
    ])
    expect([
      ...collidingItemIds({ ...plan, items: [item({ x: 600, width: 1000 })] }),
    ]).toEqual([])
  })
})

describe('doorBlockingItemIds', () => {
  // A 4 x 3 m room; the door in its top wall is hinged at x = 500 and swings 800 mm into the room.
  const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
  const base = { ...createEmptyPlan(), rooms: [room] }
  const host = {
    kind: 'roomEdge' as const,
    roomId: room.id,
    pointId: room.points[0].id,
  }
  const line = openingHostLine(base, host)
  if (!line) throw new Error('no host line')
  const door = createOpening('door', host, 500, line)
  const plan = { ...base, openings: [door] }
  const ids = (items: Item[]) => [...doorBlockingItemIds({ ...plan, items })]

  it('reports an item standing where the door opens', () => {
    expect(
      ids([item({ id: 'a', x: 900, y: 400, width: 400, depth: 400 })]),
    ).toEqual(['a'])
  })

  it('does not report an item beside the swing, or outside its arc', () => {
    expect(ids([item({ id: 'a', x: 2500, y: 600, width: 1000 })])).toEqual([])
    // In the corner of the swing's box, but beyond the arc of the leaf.
    expect(
      ids([item({ id: 'a', x: 1250, y: 750, width: 100, depth: 100 })]),
    ).toEqual([])
  })

  it('lets a door open over a rug, and under a shelf above its top', () => {
    expect(
      ids([
        item({ id: 'rug', x: 900, y: 400, width: 400, depth: 400, height: 10 }),
        item({
          id: 'shelf',
          x: 900,
          y: 400,
          width: 400,
          depth: 400,
          elevation: 2100,
          height: 200,
        }),
      ]),
    ).toEqual([])
  })

  it('measures the top of the door from the floor, sill included', () => {
    const raised = { ...door, sillHeight: 300 }
    const shelf = item({
      id: 'shelf',
      x: 900,
      y: 400,
      width: 400,
      depth: 400,
      elevation: 2100,
      height: 200,
    })
    expect([
      ...doorBlockingItemIds({ ...base, openings: [raised], items: [shelf] }),
    ]).toEqual(['shelf'])
  })

  it('ignores windows', () => {
    const window = createOpening('window', host, 500, line)
    expect([
      ...doorBlockingItemIds({
        ...base,
        openings: [window],
        items: [item({ id: 'a', x: 900, y: 400, width: 400, depth: 400 })],
      }),
    ]).toEqual([])
  })
})
