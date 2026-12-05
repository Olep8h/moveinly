import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  createPolygonRoom,
  createRectRoom,
  createStructure,
  createWall,
} from '../plan/factory'
import { signedArea } from '../geometry/polygon'
import { createOpening, openingHostLine } from '../plan/openings'
import { createProduct } from '../plan/products'
import { PALETTE_IDS } from '../taste/styles'
import { RAILING_HEIGHT, planScene } from './planScene'
import { PALETTE_COLORS } from './productLook'
import type { OpeningHost, PlanDocument, Product } from '../plan/schema'
import type { Prism } from './planScene'

// A 4 x 3 m room with its corner at the origin; walls 150 mm thick, ceiling at 2600 mm.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const base: PlanDocument = { ...createEmptyPlan(), rooms: [room] }
const topEdge: OpeningHost = {
  kind: 'roomEdge',
  roomId: room.id,
  pointId: room.points[0].id,
}

function withOpening(
  plan: PlanDocument,
  type: 'door' | 'window',
  host: OpeningHost,
  offset: number,
): PlanDocument {
  const line = openingHostLine(plan, host)
  if (!line) throw new Error('no host line')
  return {
    ...plan,
    openings: [...plan.openings, createOpening(type, host, offset, line)],
  }
}

/** The extent of a prism along X, and its heights: enough to tell the pieces of a wall apart. */
const span = (prism: Prism) => ({
  x: [
    Math.min(...prism.footprint.map((p) => Math.round(p.x))),
    Math.max(...prism.footprint.map((p) => Math.round(p.x))),
  ],
  z: [prism.from, prism.to],
})

/** Pieces of the walls above y = 0 (the top wall of the room), left to right, bottom to top. */
function topWall(plan: PlanDocument) {
  return planScene(plan)
    .walls.filter((prism) => prism.footprint.every((p) => p.y <= 0.001))
    .map(span)
    .sort((a, b) => a.x[0] - b.x[0] || a.z[0] - b.z[0])
}

describe('planScene', () => {
  it('is empty for an empty plan', () => {
    const scene = planScene(createEmptyPlan())
    expect(scene.walls).toEqual([])
    expect(scene.floors).toEqual([])
    expect(scene.ceilings).toEqual([])
    expect(scene.bounds).toBeNull()
  })

  it('has a ceiling over every indoor room at its height (the walk)', () => {
    const own = {
      ...createRectRoom({ x: 5000, y: 0, width: 2000, depth: 2000 }),
      ceilingHeight: 2700,
    }
    const balcony = {
      ...createRectRoom({ x: 0, y: 3150, width: 4000, depth: 1000 }),
      kind: 'balcony' as const,
    }
    const plan = { ...base, rooms: [room, own, balcony] }
    expect(planScene(plan).ceilings).toEqual([
      { footprint: room.points.map(({ x, y }) => ({ x, y })), height: 2600 },
      { footprint: own.points.map(({ x, y }) => ({ x, y })), height: 2700 },
    ])
  })

  it('gives a room a floor and four walls up to the ceiling', () => {
    const scene = planScene(base)
    expect(scene.floors).toEqual([
      {
        footprint: room.points.map(({ x, y }) => ({ x, y })),
        isOutdoor: false,
      },
    ])
    expect(scene.walls).toHaveLength(4)
    expect(
      scene.walls.every((wall) => wall.from === 0 && wall.to === 2600),
    ).toBe(true)
    // The top wall keeps its mitred corners.
    expect(topWall(base)).toEqual([{ x: [-150, 4150], z: [0, 2600] }])
    expect(scene.bounds).toEqual({
      minX: -150,
      minY: -150,
      maxX: 4150,
      maxY: 3150,
      height: 2600,
    })
  })

  it('uses the height of the room when it has its own', () => {
    const tall = { ...room, ceilingHeight: 3000 }
    expect(planScene({ ...base, rooms: [tall] }).walls[0].to).toBe(3000)
  })

  it('cuts a door out of a wall, leaving a lintel over it', () => {
    // A door 800 wide and 2000 high, from x = 1000.
    expect(topWall(withOpening(base, 'door', topEdge, 1000))).toEqual([
      { x: [-150, 1000], z: [0, 2600] },
      { x: [1000, 1800], z: [2000, 2600] },
      { x: [1800, 4150], z: [0, 2600] },
    ])
  })

  it('cuts a window out of a wall, leaving the wall under and over it, and puts glass in', () => {
    // A window 1200 wide, from 900 to 2300 above the floor, from x = 2000.
    const plan = withOpening(base, 'window', topEdge, 2000)
    expect(topWall(plan)).toEqual([
      { x: [-150, 2000], z: [0, 2600] },
      { x: [2000, 3200], z: [0, 900] },
      { x: [2000, 3200], z: [2300, 2600] },
      { x: [3200, 4150], z: [0, 2600] },
    ])
    const [glass] = planScene(plan).glass
    expect(span(glass)).toEqual({ x: [2000, 3200], z: [900, 2300] })
  })

  it('handles two openings in one wall, and one that reaches the ceiling', () => {
    let plan = withOpening(base, 'door', topEdge, 500)
    plan = withOpening(plan, 'door', topEdge, 2500)
    plan = {
      ...plan,
      openings: plan.openings.map((opening, index) =>
        index === 1 ? { ...opening, height: 2600 } : opening,
      ),
    }
    expect(topWall(plan)).toEqual([
      { x: [-150, 500], z: [0, 2600] },
      { x: [500, 1300], z: [2000, 2600] },
      { x: [1300, 2500], z: [0, 2600] },
      // No lintel over the second door: it is as high as the room.
      { x: [3300, 4150], z: [0, 2600] },
    ])
  })

  it('cuts the wall of the neighbouring room that lies in the same band', () => {
    const above = createRectRoom({ x: 0, y: -3150, width: 4000, depth: 3000 })
    const plan = withOpening(
      { ...base, rooms: [room, above] },
      'door',
      topEdge,
      1000,
    )
    // Both rooms have a wall between y = -150 and y = 0: each has the door cut out.
    const pieces = topWall(plan).filter(
      (piece) => piece.x[0] === 1000 && piece.x[1] === 1800,
    )
    expect(pieces).toEqual([
      { x: [1000, 1800], z: [2000, 2600] },
      { x: [1000, 1800], z: [2000, 2600] },
    ])
  })

  it('builds free walls, with their own height when set', () => {
    const wall = createWall({ a: { x: 0, y: 5000 }, b: { x: 2000, y: 5000 } })
    const scene = planScene({
      ...createEmptyPlan(),
      walls: [{ ...wall, height: 1200 }],
    })
    expect(scene.walls).toHaveLength(1)
    expect(scene.walls[0]).toMatchObject({ from: 0, to: 1200 })
  })

  it('makes a railing low, and leaves an open side empty', () => {
    const balcony = {
      ...room,
      kind: 'balcony' as const,
      points: room.points.map((point, index) => ({
        ...point,
        boundary: index === 0 ? ('none' as const) : ('railing' as const),
      })),
    }
    const scene = planScene({ ...base, rooms: [balcony] })
    expect(scene.walls).toEqual([])
    expect(scene.railings).toHaveLength(3)
    expect(scene.railings.every((r) => r.to === RAILING_HEIGHT)).toBe(true)
    expect(scene.floors[0].isOutdoor).toBe(true)
  })

  it('stands furniture and columns on the plan, in their shape and height', () => {
    // A kind without a model of its own: it is shown as its shape (see itemModels for the rest).
    const sofa = createItem({
      kind: 'platform',
      name: 'Sofa',
      x: 1000,
      y: 1000,
      width: 2600,
      depth: 1700,
      height: 850,
      color: '#fbc1b8',
      shape: { kind: 'l', cutWidth: 1650, cutDepth: 800, cutSide: 'right' },
    })
    const shelf = {
      ...sofa,
      id: 'shelf',
      shape: { kind: 'rect' as const },
      elevation: 1500,
      height: 300,
    }
    const column = createStructure({ x: 3000, y: 2000, width: 300, depth: 300 })
    const scene = planScene({
      ...base,
      items: [sofa, shelf],
      structures: [column],
    })
    // An L shape is two blocks; the second item hangs between 1500 and 1800.
    expect(scene.items.map((item) => [item.color, item.from, item.to])).toEqual(
      [
        ['#fbc1b8', 0, 850],
        ['#fbc1b8', 0, 850],
        ['#fbc1b8', 1500, 1800],
      ],
    )
    expect(scene.columns).toEqual([
      expect.objectContaining({ from: 0, to: 2600 }),
    ])
  })

  it('cuts a railing where a door of the room behind it opens onto the balcony', () => {
    // A balcony under the room, fenced all round, as older plans have it; the room's door leads onto it.
    const balcony = {
      ...createRectRoom({ x: 0, y: 3150, width: 4000, depth: 1200 }),
      kind: 'balcony' as const,
    }
    const fenced = {
      ...balcony,
      points: balcony.points.map((point) => ({
        ...point,
        boundary: 'railing' as const,
      })),
    }
    const bottomEdge: OpeningHost = {
      kind: 'roomEdge',
      roomId: room.id,
      pointId: room.points[2].id,
    }
    // The bottom edge runs right to left: offset 1000 puts the door at x 2200..3000.
    const plan = withOpening(
      { ...base, rooms: [room, fenced] },
      'door',
      bottomEdge,
      1000,
    )
    const across = planScene(plan).railings.filter((railing) =>
      railing.footprint.every((p) => p.y <= 3150.001),
    )
    for (const railing of across) {
      const xs = railing.footprint.map((p) => Math.round(p.x))
      const overlapsDoor = Math.min(...xs) < 3000 && Math.max(...xs) > 2200
      expect(overlapsDoor).toBe(false)
    }
    expect(across.length).toBe(2)
  })

  it('keeps the corner of the wall when a door starts right at it', () => {
    // A door from the very start of the top wall, as high as the room: only the corner is left there.
    let plan = withOpening(base, 'door', topEdge, 0)
    plan = {
      ...plan,
      openings: plan.openings.map((opening) => ({ ...opening, height: 2600 })),
    }
    expect(topWall(plan)).toEqual([
      { x: [-150, 0], z: [0, 2600] },
      { x: [800, 4150], z: [0, 2600] },
    ])
  })

  it('makes only convex pieces with an area, also beside an inner corner', () => {
    const lShaped = createPolygonRoom({
      points: [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 2000 },
        { x: 2000, y: 2000 },
        { x: 2000, y: 4000 },
        { x: 0, y: 4000 },
      ],
    })
    // The edge that ends in the inner corner at (2000, 2000), with a door right up to it.
    const host: OpeningHost = {
      kind: 'roomEdge',
      roomId: lShaped.id,
      pointId: lShaped.points[2].id,
    }
    const plan = withOpening(
      { ...createEmptyPlan(), rooms: [lShaped] },
      'door',
      host,
      1150,
    )
    for (const prism of planScene(plan).walls) {
      expect(isConvex(prism.footprint)).toBe(true)
      expect(Math.abs(signedArea(prism.footprint))).toBeGreaterThan(1)
      expect(prism.to).toBeGreaterThan(prism.from)
    }
  })

  it('never builds higher than the wall, nor puts glass above it', () => {
    const wall = createWall({ a: { x: 0, y: 5000 }, b: { x: 3000, y: 5000 } })
    const low = { ...wall, height: 800 }
    const plan = withOpening(
      { ...createEmptyPlan(), walls: [low] },
      'window',
      { kind: 'wall', wallId: low.id },
      500,
    )
    const scene = planScene(plan)
    expect(scene.walls.every((prism) => prism.to <= 800)).toBe(true)
    expect(scene.glass).toEqual([])
  })
})

describe('planScene: furniture', () => {
  it('shows furniture as its model, not as a block', () => {
    const table = {
      ...createItem({
        kind: 'table',
        name: 'Table',
        x: 2000,
        y: 1500,
        width: 1400,
        depth: 800,
        height: 750,
        color: '#e0cdbf',
      }),
      clearanceUnder: 700,
    }
    const scene = planScene({ ...base, items: [table] })
    // A top and four legs.
    expect(scene.items).toHaveLength(5)
    expect(scene.items.filter((solid) => solid.from === 0)).toHaveLength(4)
    expect(scene.bounds?.height).toBe(2600)
  })
})

describe('planScene: how a catalogue product looks', () => {
  // A platform has no model of its own: one solid, in the colour it is shown in.
  const block = createItem({
    kind: 'platform',
    name: 'Block',
    x: 2000,
    y: 1500,
    width: 1000,
    depth: 600,
    height: 500,
    color: '#cfe6fa',
  })
  const shown = (product: Partial<Product> | null) => {
    const linked =
      product === null
        ? null
        : createProduct({ name: 'From the catalogue', ...product })
    const scene = planScene({
      ...base,
      items: [linked ? { ...block, productId: linked.id } : block],
      products: linked ? [linked] : [],
    })
    return scene.items.map(({ color, finish }) => ({ color, finish }))
  }

  it("keeps an item's own colour, plain, without a product or without the catalogue's tags", () => {
    const own = [{ color: '#cfe6fa', finish: 'plain' }]
    expect(shown(null)).toEqual(own)
    // A product added by its link has no palette or materials.
    expect(shown({ url: 'https://shop.example/sofa' })).toEqual(own)
  })

  it.each(PALETTE_IDS)(
    'colours an item by its product palette: %s',
    (palette) => {
      expect(shown({ palette })).toEqual([
        { color: PALETTE_COLORS[palette], finish: 'plain' },
      ])
    },
  )

  it.each([
    ['light-wood', 'wood'],
    ['dark-wood', 'wood'],
    ['wood', 'wood'],
    ['rattan', 'wood'],
    ['fabric', 'fabric'],
    ['leather', 'leather'],
    ['metal', 'metal'],
    ['stone', 'stone'],
    ['brick', 'stone'],
    ['plaster', 'stone'],
  ] as const)('gives material %s the finish %s', (material, finish) => {
    // Without a palette the item keeps its own colour; the finish comes anyway.
    expect(shown({ materials: [material] })).toEqual([
      { color: '#cfe6fa', finish },
    ])
  })

  it('shows the material one sees: the cover before the frame, metal last', () => {
    expect(shown({ palette: 'dark', materials: ['metal', 'fabric'] })).toEqual([
      { color: PALETTE_COLORS.dark, finish: 'fabric' },
    ])
    expect(shown({ materials: ['metal', 'wood'] })[0].finish).toBe('wood')
  })

  it('shades every piece of a model from the palette colour, and leaves the plan alone', () => {
    const sofa = createItem({
      kind: 'sofa',
      name: 'Sofa',
      x: 2000,
      y: 1500,
      width: 2000,
      depth: 900,
      height: 800,
      color: '#fbc1b8',
    })
    const product = createProduct({
      name: 'Arlo',
      palette: 'warm',
      materials: ['fabric'],
    })
    const plan: PlanDocument = {
      ...base,
      items: [{ ...sofa, productId: product.id }],
      products: [product],
    }
    const own = planScene({ ...base, items: [sofa] }).items
    const tagged = planScene(plan).items
    expect(
      tagged.map(({ footprint, from, to }) => ({ footprint, from, to })),
    ).toEqual(own.map(({ footprint, from, to }) => ({ footprint, from, to })))
    expect(tagged.some((solid) => solid.color === PALETTE_COLORS.warm)).toBe(
      true,
    )
    expect(
      tagged.some((solid) => own.some((o) => o.color === solid.color)),
    ).toBe(false)
    expect(tagged.every((solid) => solid.finish === 'fabric')).toBe(true)
    expect(plan.items[0].color).toBe('#fbc1b8')
  })
})

/** True when a polygon turns the same way at every corner. */
function isConvex(points: ReadonlyArray<{ x: number; y: number }>): boolean {
  let sign = 0
  for (let index = 0; index < points.length; index++) {
    const a = points[index]
    const b = points[(index + 1) % points.length]
    const c = points[(index + 2) % points.length]
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
    if (Math.abs(cross) < 1e-6) continue
    if (sign !== 0 && Math.sign(cross) !== sign) return false
    sign = Math.sign(cross)
  }
  return true
}
