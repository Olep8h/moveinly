import { describe, expect, it } from 'vitest'
import { candidateOf, itemFrame, limitsAround } from './freeSpaceLimits'
import { createEmptyPlan, createItem, createRectRoom } from './factory'
import { createOpening, openingHostLine } from './openings'
import type { Item, Opening, PlanDocument } from './schema'

// A 4 x 3 m room with its inner corner at the origin.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const make = (input: Partial<Item> & { kind?: string } = {}): Item => ({
  ...createItem({
    kind: 'sofa',
    name: 'Sofa',
    x: 2000,
    y: 450,
    width: 2000,
    depth: 900,
    height: 800,
    color: '#fbc1b8',
  }),
  ...input,
})
const sofa = make({ id: 'sofa' })
const planWith = (...items: Item[]): PlanDocument => ({
  ...createEmptyPlan(),
  rooms: [room],
  items,
})
const itemLimits = (plan: PlanDocument, item: Item) =>
  limitsAround(plan, item).filter((limit) => limit.kind === 'item')

describe('candidateOf', () => {
  it('takes the new sizes and drops ignoreOverlap', () => {
    const candidate = candidateOf(
      { ...sofa, ignoreOverlap: true },
      { width: 2400, depth: 950, height: 850 },
    )
    expect(candidate).toMatchObject({
      x: sofa.x,
      y: sofa.y,
      width: 2400,
      depth: 950,
      height: 850,
    })
    expect(candidate.ignoreOverlap).toBeUndefined()
  })

  it('keeps an L notch in mm, and makes a rect when the notch no longer fits', () => {
    const corner = {
      ...sofa,
      depth: 1600,
      shape: {
        kind: 'l' as const,
        cutSide: 'right' as const,
        cutWidth: 1200,
        cutDepth: 500,
      },
    }
    expect(
      candidateOf(corner, { width: 2600, depth: 1600, height: 800 }).shape,
    ).toEqual(corner.shape)
    expect(
      candidateOf(corner, { width: 1100, depth: 1600, height: 800 }).shape,
    ).toEqual({ kind: 'rect' })
  })

  it('keeps a U notch only while the arms and the back leave room', () => {
    const u = {
      ...sofa,
      shape: { kind: 'u' as const, armWidth: 600, seatDepth: 500 },
    }
    expect(
      candidateOf(u, { width: 2000, depth: 900, height: 800 }).shape,
    ).toEqual(u.shape)
    expect(
      candidateOf(u, { width: 1200, depth: 900, height: 800 }).shape,
    ).toEqual({ kind: 'rect' })
  })

  it('keeps clearanceUnder only below the new height, and seatHeight within it', () => {
    const desk = { ...sofa, height: 750, clearanceUnder: 700, seatHeight: 450 }
    const low = candidateOf(desk, { width: 1200, depth: 600, height: 400 })
    expect(low.clearanceUnder).toBeUndefined()
    expect(low.seatHeight).toBe(400)
    expect(
      candidateOf(desk, { width: 1200, depth: 600, height: 760 })
        .clearanceUnder,
    ).toBe(700)
  })
})

describe('limitsAround', () => {
  it('has a building limit for every wall of the room', () => {
    expect(
      limitsAround(planWith(sofa), sofa).filter(
        (limit) => limit.kind === 'building',
      ),
    ).toHaveLength(4)
  })

  it('leaves out the item, what stands on it, and items the user said may overlap', () => {
    const table = make({ id: 'table', kind: 'table', height: 750 })
    const lamp = make({
      id: 'lamp',
      kind: 'table_lamp',
      width: 300,
      depth: 300,
      height: 500,
      elevation: 750,
      standsOn: 'table',
    })
    const chair = make({ id: 'chair', x: 3500, ignoreOverlap: true })
    expect(itemLimits(planWith(table, lamp, chair), table)).toEqual([])
  })

  it('a rug never blocks', () => {
    const rug = make({ id: 'rug', x: 3600, width: 400, height: 10 })
    const [limit] = itemLimits(planWith(sofa, rug), sofa)
    expect(
      limit.blocks(candidateOf(sofa, { width: 4000, depth: 900, height: 800 })),
    ).toBe(false)
  })

  it('a shelf hung at 1500 blocks only a tall candidate', () => {
    const shelf = make({
      id: 'shelf',
      x: 3600,
      y: 150,
      width: 400,
      depth: 300,
      height: 300,
      elevation: 1500,
    })
    const [limit] = itemLimits(planWith(sofa, shelf), sofa)
    const over = { width: 3600, depth: 900 }
    expect(limit.blocks(candidateOf(sofa, { ...over, height: 800 }))).toBe(
      false,
    )
    expect(limit.blocks(candidateOf(sofa, { ...over, height: 2000 }))).toBe(
      true,
    )
  })

  it('a swinging door gives a limit; a sliding door and a passage do not', () => {
    const host = {
      kind: 'roomEdge' as const,
      roomId: room.id,
      pointId: room.points[0].id,
    }
    const line = openingHostLine(planWith(), host)
    if (!line) throw new Error('no host line')
    const door = createOpening('door', host, 200, line)
    const sliding = {
      ...createOpening('door', host, 1200, line),
      operation: 'sliding',
    } as Opening
    const passage = createOpening('passage', host, 2500, line)
    const doors = (openings: Opening[]) =>
      limitsAround({ ...planWith(sofa), openings }, sofa).filter(
        (limit) => limit.kind === 'door',
      )
    expect(doors([door])).toHaveLength(1)
    expect(doors([sliding, passage])).toEqual([])
  })
})

describe('itemFrame', () => {
  it('sends the back middle of a turned item to (0, -depth / 2) and back', () => {
    const frame = itemFrame({ ...sofa, x: 450, y: 1500, rotation: 270 })
    const local = frame.toLocal({ x: 0, y: 1500 })
    expect(local.x).toBeCloseTo(0)
    expect(local.y).toBeCloseTo(-450)
    const plan = frame.toPlan({ x: 0, y: -450 })
    expect(plan.x).toBeCloseTo(0)
    expect(plan.y).toBeCloseTo(1500)
  })
})
