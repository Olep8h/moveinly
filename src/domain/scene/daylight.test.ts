import { describe, expect, it } from 'vitest'
import { polygonArea, polygonContainsPoint } from '../geometry/polygon'
import { createEmptyPlan, createRectRoom, createWall } from '../plan/factory'
import { createOpening, openingHostLine } from '../plan/openings'
import { daylightPatches } from './daylight'
import type { Opening, OpeningHost, PlanDocument, Room } from '../plan/schema'

// A room 4 x 3 m at the origin.
const room = createRectRoom({
  x: 0,
  y: 0,
  width: 4000,
  depth: 3000,
  name: 'Living',
})

function windowIn(
  plan: PlanDocument,
  host: OpeningHost,
  offset: number,
  extra: Partial<Opening> = {},
): Opening {
  const line = openingHostLine(plan, host)
  if (!line) throw new Error('no host line')
  return { ...createOpening('window', host, offset, line), ...extra } as Opening
}

const topEdge = (of: Room): OpeningHost => ({
  kind: 'roomEdge',
  roomId: of.id,
  pointId: of.points[0].id,
})

const withWindow = (rooms: Room[], extra: Partial<Opening> = {}) => {
  const base = { ...createEmptyPlan(), rooms }
  return {
    ...base,
    openings: [windowIn(base, topEdge(rooms[0]), 1000, extra)],
  }
}

describe('daylightPatches', () => {
  it('a window lights the floor in front of it, inside the room', () => {
    const plan = withWindow([room], {
      width: 1200,
      sillHeight: 900,
      height: 1400,
    })
    const patches = daylightPatches(plan)
    expect(patches).toHaveLength(1)
    const [patch] = patches
    // Every corner is in the room (or on its edge), below the window (x 1000 to 2200), not past 1.8 m.
    for (const point of patch.footprint) {
      expect(point.y).toBeGreaterThanOrEqual(-1e-6)
      expect(point.y).toBeLessThanOrEqual(1800 + 1e-6)
    }
    expect(polygonContainsPoint(patch.footprint, { x: 1600, y: 300 })).toBe(
      true,
    )
    expect(polygonContainsPoint(patch.footprint, { x: 1600, y: -300 })).toBe(
      false,
    )
    expect(patch.strength).toBeCloseTo(0.7, 9)
    // It starts at the window, as wide as it.
    expect(patch.from).toEqual({ a: { x: 1000, y: 0 }, b: { x: 2200, y: 0 } })
  })

  it('a window to the floor is stronger and reaches deeper', () => {
    const low = daylightPatches(
      withWindow([room], { sillHeight: 900, height: 1400 }),
    )
    const tall = daylightPatches(
      withWindow([room], { sillHeight: 0, height: 2400 }),
    )
    expect(tall[0].strength).toBe(1)
    expect(polygonArea(tall[0].footprint)).toBeGreaterThan(
      polygonArea(low[0].footprint),
    )
  })

  it('stays in a shallow room', () => {
    const shallow = createRectRoom({
      x: 0,
      y: 0,
      width: 4000,
      depth: 800,
      name: 'Hall',
    })
    const [patch] = daylightPatches(
      withWindow([shallow], { sillHeight: 0, height: 2400 }),
    )
    for (const point of patch.footprint)
      expect(point.y).toBeLessThanOrEqual(800 + 1e-6)
  })

  it('no light from a balcony’s window or a window in a free wall', () => {
    const balcony: Room = { ...room, kind: 'balcony' }
    expect(daylightPatches(withWindow([balcony]))).toEqual([])
    const wall = createWall({ a: { x: 0, y: 5000 }, b: { x: 4000, y: 5000 } })
    const base = { ...createEmptyPlan(), rooms: [room], walls: [wall] }
    const plan = {
      ...base,
      openings: [windowIn(base, { kind: 'wall', wallId: wall.id }, 1000)],
    }
    expect(daylightPatches(plan)).toEqual([])
  })

  it('a window between a room and its loggia lights the room, on whichever face it was put', () => {
    // The room above, the loggia below, one wall band (150 mm by default) between them.
    const loggia: Room = {
      ...createRectRoom({
        x: 0,
        y: 0,
        width: 4000,
        depth: 1500,
        name: 'Loggia',
      }),
      kind: 'loggia',
    }
    const living = createRectRoom({
      x: 0,
      y: -3150,
      width: 4000,
      depth: 3000,
      name: 'Living',
    })
    const base = { ...createEmptyPlan(), rooms: [living, loggia] }
    // On the loggia's top edge (its first edge), seen from the loggia.
    const plan = { ...base, openings: [windowIn(base, topEdge(loggia), 1000)] }
    const [patch] = daylightPatches(plan)
    expect(patch).toBeDefined()
    expect(polygonContainsPoint(patch.footprint, { x: 1600, y: -400 })).toBe(
      true,
    )
    for (const point of patch.footprint)
      expect(point.y).toBeLessThanOrEqual(-150 + 1e-6)
    expect(patch.from.a.y).toBeCloseTo(-150, 6)
  })

  it('no daylight through a window between two indoor rooms', () => {
    const hall = createRectRoom({
      x: 0,
      y: 3150,
      width: 4000,
      depth: 2000,
      name: 'Hall',
    })
    const base = { ...createEmptyPlan(), rooms: [room, hall] }
    const plan = { ...base, openings: [windowIn(base, topEdge(hall), 1000)] }
    expect(daylightPatches(plan)).toEqual([])
  })
})
