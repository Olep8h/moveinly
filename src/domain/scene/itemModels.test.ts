import { describe, expect, it } from 'vitest'
import { footprintParts } from '../geometry/items'
import { createItem } from '../plan/factory'
import { itemSolids } from './itemModels'
import type { Item } from '../plan/schema'

function make(kind: string, overrides: Partial<Item> = {}): Item {
  return {
    ...createItem({
      kind,
      name: kind,
      x: 1000,
      y: 2000,
      width: 1400,
      depth: 800,
      height: 750,
      color: '#e0cdbf',
    }),
    ...overrides,
  }
}

const zs = (item: Item) =>
  itemSolids(item).map((solid) => [solid.from, solid.to])
const round = (value: number) => Math.round(value * 1000) / 1000

describe('itemSolids', () => {
  it('builds a sideboard as a cabinet, a sofa bed as a sofa and a bench on legs', () => {
    for (const kind of ['sideboard', 'sofa_bed', 'bench'])
      expect(itemSolids(make(kind)).length).toBeGreaterThan(1)
    expect(itemSolids(make('sofa_bed'))).toEqual(itemSolids(make('sofa')))
    // A pouf and a pendant light are their own round shape, raised.
    for (const kind of ['pouf', 'pendant_lamp'])
      expect(
        itemSolids(make(kind, { shape: { kind: 'ellipse' } })),
      ).toHaveLength(1)
  })

  it('builds a table as a top on four legs, with nothing between them', () => {
    const solids = itemSolids(make('table', { clearanceUnder: 700 }))
    const tops = solids.filter(
      (solid) => solid.to === 750 && solid.from === 700,
    )
    const legs = solids.filter((solid) => solid.from === 0 && solid.to === 700)
    expect(tops).toHaveLength(1)
    expect(legs).toHaveLength(4)
    expect(solids).toHaveLength(5)
    // The top covers the whole footprint.
    const xs = tops[0].footprint.map((point) => round(point.x))
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([300, 1700])
  })

  it('builds a chair as legs, a seat at seat height and a back behind it', () => {
    const chair = make('chair', {
      width: 450,
      depth: 500,
      height: 850,
      seatHeight: 470,
    })
    const solids = itemSolids(chair)
    expect(solids).toHaveLength(6)
    const back = solids.find((solid) => solid.to === 850)
    expect(back?.from).toBe(470)
    // The back is at the back of the chair: the low-y side of an unturned item.
    expect(Math.max(...(back?.footprint.map((p) => p.y) ?? []))).toBeLessThan(
      2000,
    )
    expect(solids.filter((solid) => solid.to === 470)).toHaveLength(1)
  })

  it('gives a sofa a seat, a back and two arms, and a bed a mattress and a headboard', () => {
    expect(itemSolids(make('sofa', { height: 850 })).length).toBe(4)
    const bed = itemSolids(
      make('bed', { width: 1600, depth: 2000, height: 450 }),
    )
    expect(bed.length).toBeGreaterThanOrEqual(3)
    expect(Math.max(...bed.map((solid) => solid.to))).toBe(450)
  })

  it('gives a kitchen unit a recessed plinth, a body and a worktop of another shade', () => {
    const solids = itemSolids(
      make('kitchen_base_60', {
        width: 600,
        depth: 600,
        height: 900,
        color: '#e5e3e0',
      }),
    )
    expect(solids.map((solid) => solid.to)).toEqual([100, 860, 900])
    expect(new Set(solids.map((solid) => solid.color)).size).toBeGreaterThan(1)
    expect(solids.every((solid) => /^#[0-9a-f]{6}$/.test(solid.color))).toBe(
      true,
    )
  })

  it('follows the item: its place, its turn and its height above the floor', () => {
    const flat = itemSolids(make('table', { clearanceUnder: 700 }))
    const raised = itemSolids(
      make('table', { clearanceUnder: 700, elevation: 500 }),
    )
    expect(raised.map((solid) => solid.from)).toEqual(
      flat.map((solid) => solid.from + 500),
    )
    const turned = itemSolids(
      make('chair', { rotation: 90, width: 450, depth: 500, height: 850 }),
    )
    const back = turned.find((solid) => solid.to === 850)
    // Turned a quarter clockwise, the back faces right.
    expect(
      Math.min(...(back?.footprint.map((p) => p.x) ?? [])),
    ).toBeGreaterThan(1000)
  })

  it('uses the shape of the item for what has no model of its own', () => {
    const box = make('something_else')
    expect(itemSolids(box)).toEqual(
      footprintParts(box).map((footprint) => ({
        footprint,
        from: 0,
        to: 750,
        color: '#e0cdbf',
        finish: 'plain',
      })),
    )
  })

  it('builds the same model in the colour and finish of a look', () => {
    const sofa = make('sofa')
    const own = itemSolids(sofa)
    const looked = itemSolids(sofa, { color: '#4a4440', finish: 'leather' })
    expect(looked).toHaveLength(own.length)
    looked.forEach((solid, index) => {
      expect(solid.footprint).toEqual(own[index].footprint)
      expect(solid.finish).toBe('leather')
    })
    expect(looked.map((solid) => solid.color)).toContain('#4a4440')
    expect(sofa.color).toBe('#e0cdbf')
  })

  it('treats anything with room under it as a table, and anything with a seat as a chair', () => {
    expect(
      itemSolids(make('my_bench', { clearanceUnder: 400, height: 450 })),
    ).toHaveLength(5)
    expect(
      zs(make('my_stool', { seatHeight: 450, height: 450 })).filter(
        ([, to]) => to === 450,
      ),
    ).toHaveLength(1)
  })

  it('keeps the shape of a corner sofa and of a U-shaped one', () => {
    const corner = make('sofa_corner', {
      width: 2600,
      depth: 1700,
      height: 850,
      shape: { kind: 'l', cutWidth: 1650, cutDepth: 800, cutSide: 'right' },
    })
    const u = make('sofa_u', {
      width: 3000,
      depth: 2000,
      height: 850,
      shape: { kind: 'u', armWidth: 900, seatDepth: 1000 },
    })
    for (const item of [corner, u]) {
      const solids = itemSolids(item)
      // The seat is the footprint of the item; backs stand on it.
      const seats = solids.filter((solid) => solid.from === 0)
      expect(seats).toHaveLength(footprintParts(item).length)
      expect(solids.length).toBeGreaterThan(seats.length)
    }
  })
})

describe('itemSolids: cases from the review', () => {
  const inside = (item: Item) => {
    // Every corner of every solid lies on the item's own shape (a millimetre of slack).
    const parts = footprintParts(item)
    const isIn = (
      point: { x: number; y: number },
      part: Array<{ x: number; y: number }>,
    ) => {
      const signs = part.map((a, index) => {
        const b = part[(index + 1) % part.length]
        return (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x)
      })
      return (
        signs.every((sign) => sign >= -1500) ||
        signs.every((sign) => sign <= 1500)
      )
    }
    return itemSolids(item).every((solid) =>
      solid.footprint.every((point) => parts.some((part) => isIn(point, part))),
    )
  }

  it('keeps to the shape of the item when its model is made for another shape', () => {
    const l = {
      kind: 'l' as const,
      cutWidth: 700,
      cutDepth: 400,
      cutSide: 'right' as const,
    }
    const u = { kind: 'u' as const, armWidth: 300, seatDepth: 300 }
    for (const kind of [
      'wardrobe',
      'bed',
      'bookshelf',
      'counter',
      'chair',
      'bathtub',
      'kitchen_corner',
    ])
      for (const shape of [l, u, { kind: 'ellipse' as const }])
        expect(
          inside(make(kind, { shape, height: 900 })),
          `${kind} ${shape.kind}`,
        ).toBe(true)
  })

  it('puts the front of things at the front', () => {
    // Unturned, the back is the low-y side: y from 1600 to 2400 for these items.
    const ys = (solid: { footprint: Array<{ y: number }> }) =>
      solid.footprint.map((p) => p.y)
    const sofaBack = itemSolids(make('sofa', { height: 850 })).find(
      (solid) => solid.to === 850 && Math.max(...ys(solid)) < 2000,
    )
    expect(sofaBack).toBeDefined()
    const headboard = itemSolids(make('bed', { height: 450 })).find(
      (solid) =>
        solid.to === 450 &&
        Math.max(...ys(solid)) - Math.min(...ys(solid)) < 100,
    )
    expect(
      Math.max(...ys(headboard ?? { footprint: [{ y: 9999 }] })),
    ).toBeLessThan(1700)
    // A worktop overhangs the body at the front.
    const [, body, worktop] = itemSolids(
      make('kitchen_base_60', { height: 900 }),
    )
    expect(Math.max(...ys(worktop))).toBeGreaterThan(Math.max(...ys(body)))
    expect(Math.min(...ys(worktop))).toBe(Math.min(...ys(body)))
  })

  it('hangs a wall unit without a plinth', () => {
    const solids = itemSolids(
      make('kitchen_wall_60', { height: 720, elevation: 1400 }),
    )
    expect(Math.min(...solids.map((solid) => solid.from))).toBe(1400)
    expect(solids.filter((solid) => solid.to - solid.from < 100)).toEqual([])
  })

  it('never has two tops of different colours in one plane', () => {
    const solids = itemSolids(
      make('washbasin', { width: 600, depth: 450, height: 850 }),
    )
    const tops = solids
      .filter((solid) => solid.to === 850)
      .map((solid) => solid.color)
    expect(new Set(tops).size).toBe(1)
  })
})
