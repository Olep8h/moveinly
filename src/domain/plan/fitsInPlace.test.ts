import { describe, expect, it } from 'vitest'
import { fitsInPlace } from './fitsInPlace'
import { freeSpaceAround } from './freeSpace'
import { candidateOf } from './freeSpaceLimits'
import { collidingItemIds } from '../geometry/items'
import { doorBlockingItemIds, windowBlockingItemIds } from './clearance'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createWall,
} from './factory'
import { createOpening, openingHostLine } from './openings'
import { expectSameAroundAll } from './planAround.fixture'
import { stackOf } from './stacking'
import type { Judged } from './planAround.fixture'
import type { Fit } from './fitsInPlace'
import type { Item, Opening, PlanDocument, Room } from './schema'

// A 4 x 3 m room with its inner corner at the origin; walls 150 thick, ceiling 2600.
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
/** A sofa 2000 x 900 x 800 against the top wall in the middle, unless told otherwise. */
const item = (input: Partial<Item>): Item => ({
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
const planOf = (
  items: Item[],
  extra: { rooms?: Room[]; openings?: Opening[] } = {},
): PlanDocument => ({
  ...createEmptyPlan(),
  rooms: [room],
  ...extra,
  items,
})
/** A door in the top wall of `room`, `offset` from its left end, swinging into the room. */
const topDoor = (offset: number): Opening => {
  const host = {
    kind: 'roomEdge' as const,
    roomId: room.id,
    pointId: room.points[0].id,
  }
  const line = openingHostLine(planOf([]), host)
  if (!line) throw new Error('no host line')
  return createOpening('door', host, offset, line)
}

type Size = { width: number; depth: number; height?: number }
/** Every fit found below, to check the warnings against at the end. */
const fitted: { plan: PlanDocument; standIn: Item; size: Size; fit: Fit }[] = []
/** Every place judged below, to judge again on its neighbourhood at the end. */
const judged: Judged[] = []
const fit = (plan: PlanDocument, standIn: Item, size: Size) => {
  judged.push({
    plan,
    itemId: standIn.id,
    size: { height: null, ...size },
  })
  const result = fitsInPlace(plan, standIn.id, size)
  if (result?.fits) fitted.push({ plan, standIn, size, fit: result })
  return result
}

describe('fitsInPlace', () => {
  it('a wider sofa slides left, away from a door', () => {
    const sofa = item({})
    const plan = planOf([sofa], { openings: [topDoor(3150)] })
    expect(fit(plan, sofa, { width: 2400, depth: 900 })).toEqual({
      fits: true,
      centre: { x: 1950, y: 450 },
    })
  })

  it('in a corner a wider product grows away from the wall', () => {
    const sofa = item({ x: 1000 })
    expect(fit(planOf([sofa]), sofa, { width: 2400, depth: 900 })).toEqual({
      fits: true,
      centre: { x: 1200, y: 450 },
    })
  })

  it('a deeper product grows forward from the wall', () => {
    const sofa = item({})
    expect(fit(planOf([sofa]), sofa, { width: 2000, depth: 1000 })).toEqual({
      fits: true,
      centre: { x: 2000, y: 500 },
    })
  })

  it('a low product fits under a wall cabinet, a tall one does not', () => {
    const sideboard = item({ x: 3500, y: 200, width: 1000, depth: 400 })
    const cabinet = item({
      x: 3600,
      y: 175,
      width: 400,
      depth: 350,
      height: 700,
      elevation: 1500,
    })
    const plan = planOf([sideboard, cabinet])
    expect(
      fit(plan, sideboard, { width: 1000, depth: 400, height: 900 }),
    ).toEqual({ fits: true, centre: { x: 3500, y: 200 } })
    expect(
      fit(plan, sideboard, { width: 1000, depth: 400, height: 2000 }),
    ).toEqual({ fits: false, reason: 'no-room' })
  })

  it('too tall for the ceiling', () => {
    const sofa = item({})
    expect(
      fit(planOf([sofa]), sofa, { width: 2000, depth: 900, height: 2700 }),
    ).toEqual({ fits: false, reason: 'too-tall' })
  })

  it('the cross is not a promise: 2600 at depth 950 and 1100 at width 2200, yet not 2600 x 1100', () => {
    const sofa = item({ width: 2200, depth: 950, y: 475 })
    const bookcase = { width: 300, depth: 1500, height: 2000, y: 750 }
    const table = { height: 450 }
    const plan = planOf([
      sofa,
      item({ ...bookcase, x: 550 }),
      item({ ...bookcase, x: 3450 }),
      item({ ...table, x: 2000, y: 1300, width: 2000, depth: 400 }),
      item({ ...table, x: 3225, y: 1250, width: 150, depth: 500 }),
    ])
    expect(freeSpaceAround(plan, sofa.id)).toMatchObject({
      maxWidth: 2600,
      maxDepth: 1100,
    })
    expect(fit(plan, sofa, { width: 2600, depth: 950 })).toEqual({
      fits: true,
      centre: { x: 2000, y: 475 },
    })
    expect(fit(plan, sofa, { width: 2200, depth: 1100 })).toEqual({
      fits: true,
      centre: { x: 2000, y: 550 },
    })
    expect(fit(plan, sofa, { width: 2600, depth: 1100 })).toEqual({
      fits: false,
      reason: 'no-room',
    })
  })

  it('the place already blocks a door: the same size does not fit, a narrower one slides clear', () => {
    const sofa = item({})
    const plan = planOf([sofa], { openings: [topDoor(2700)] })
    expect(fit(plan, sofa, { width: 2000, depth: 900 })).toEqual({
      fits: false,
      reason: 'no-room',
    })
    expect(fit(plan, sofa, { width: 1700, depth: 900 })).toEqual({
      fits: true,
      centre: { x: 1850, y: 450 },
    })
  })

  it('a tall product turned to face a window slides until it covers half of it', () => {
    // A free wall along y = 0 (faces at -50 and 50) with a window from x 2400 to 3600.
    const wall = createWall({ a: { x: 0, y: 0 }, b: { x: 6000, y: 0 } })
    const host = { kind: 'wall' as const, wallId: wall.id }
    const line = openingHostLine({ ...createEmptyPlan(), walls: [wall] }, host)
    if (!line) throw new Error('no host line')
    const window = createOpening('window', host, 2400, line)
    // Turned round: its front is against the wall's face.
    const wardrobe = item({
      x: 1500,
      y: 350,
      width: 1000,
      depth: 600,
      height: 2000,
      rotation: 180,
    })
    const plan = {
      ...planOf([wardrobe], { rooms: [], openings: [window] }),
      walls: [wall],
    }
    expect(fit(plan, wardrobe, { width: 3200, depth: 600 })).toEqual({
      fits: true,
      centre: { x: 1400, y: 350 },
    })
  })

  it('a sofa drawn 5 mm into the wall: the product stands flush with the face', () => {
    const sofa = item({ y: 445 })
    expect(fit(planOf([sofa]), sofa, { width: 2000, depth: 900 })).toEqual({
      fits: true,
      centre: { x: 2000, y: 450 },
    })
  })

  it('a stand-in of odd depth turned round, a little off the wall: the same size fits flush', () => {
    // Its back faces down, 2.5 mm from the bottom wall.
    const sofa = item({ y: 2547, depth: 901, rotation: 180 })
    const result = fit(planOf([sofa]), sofa, { width: 2000, depth: 900 })
    expect(result).toMatchObject({ fits: true, centre: { x: 2000 } })
    expect(result?.fits && result.centre.y).toBeGreaterThanOrEqual(2549)
    expect(
      fit(planOf([sofa]), sofa, { width: 2000, depth: 800 }),
    ).toMatchObject({ fits: true })
  })

  it('turned by 15° a few millimetres off a free wall: the same size fits', () => {
    const angle = (15 * Math.PI) / 180
    const back = { x: Math.sin(angle), y: -Math.cos(angle) }
    const along = { x: Math.cos(angle), y: Math.sin(angle) }
    const middle = { x: 2000, y: 2000 }
    // The wall's face 3 mm behind the sofa's back: its centre line 450 + 3 + 50 from the middle.
    const centre = { x: middle.x + 503 * back.x, y: middle.y + 503 * back.y }
    const wall = createWall({
      a: { x: centre.x - 3000 * along.x, y: centre.y - 3000 * along.y },
      b: { x: centre.x + 3000 * along.x, y: centre.y + 3000 * along.y },
    })
    const sofa = item({ ...middle, rotation: 15 })
    const plan = { ...planOf([sofa], { rooms: [] }), walls: [wall] }
    expect(fit(plan, sofa, { width: 2000, depth: 900 })).toMatchObject({
      fits: true,
    })
    expect(fit(plan, sofa, { width: 1800, depth: 850 })).toMatchObject({
      fits: true,
    })
  })

  it('with nothing around, it fits where the stand-in is', () => {
    const sofa = item({ x: 500, y: 500 })
    expect(
      fit(planOf([sofa], { rooms: [] }), sofa, { width: 3000, depth: 1000 }),
    ).toEqual({ fits: true, centre: { x: 500, y: 500 } })
  })

  it('null for an unknown id or a size that is not a positive number', () => {
    const sofa = item({})
    const plan = planOf([sofa])
    for (const width of [0, -1, Number.NaN, Infinity])
      expect(fitsInPlace(plan, sofa.id, { width, depth: 900 })).toBeNull()
    expect(
      fitsInPlace(plan, sofa.id, { width: 2000, depth: 900, height: 0 }),
    ).toBeNull()
    expect(fitsInPlace(plan, 'nope', { width: 1, depth: 1 })).toBeNull()
  })

  it('what fits raises no warning once it stands there', () => {
    expect(fitted.length).toBeGreaterThanOrEqual(8)
    for (const { plan, standIn, size, fit: result } of fitted) {
      if (!result.fits) continue
      const own = stackOf(plan, standIn.id)
      const product = {
        ...candidateOf(standIn, {
          width: size.width,
          depth: size.depth,
          height: size.height ?? standIn.height,
        }),
        ...result.centre,
      }
      const placed = {
        ...plan,
        items: [...plan.items.filter((other) => !own.has(other.id)), product],
      }
      expect(collidingItemIds(placed).has(product.id)).toBe(false)
      expect(doorBlockingItemIds(placed).has(product.id)).toBe(false)
      expect(windowBlockingItemIds(placed).has(product.id)).toBe(false)
    }
  })
})

describe("on the place's neighbourhood (planAround)", () => {
  it('every place above gives the same answers', () => {
    expect(judged.length).toBeGreaterThanOrEqual(10)
    expectSameAroundAll(judged)
  })
})
