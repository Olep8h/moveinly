import { describe, expect, it } from 'vitest'
import { polygonContainsPoint } from '../geometry/polygon'
import {
  createEmptyPlan,
  createPolygonRoom,
  createRectRoom,
} from '../plan/factory'
import { CEILING_LIGHT_DROP, nearestLights, roomLights } from './roomLights'
import type { RoomLight } from './roomLights'
import type { Room } from '../plan/schema'

describe('roomLights', () => {
  it('one light per indoor room, at its middle, under its own ceiling', () => {
    const living = {
      ...createRectRoom({
        x: 0,
        y: 0,
        width: 4000,
        depth: 3000,
        name: 'Living',
      }),
      ceilingHeight: 2800,
    }
    const balcony: Room = {
      ...createRectRoom({
        x: 0,
        y: 3150,
        width: 4000,
        depth: 1200,
        name: 'Balcony',
      }),
      kind: 'balcony',
    }
    const plan = {
      ...createEmptyPlan(),
      ceilingHeight: 2600,
      rooms: [living, balcony],
    }
    const lights = roomLights(plan)
    expect(lights).toHaveLength(1)
    expect(lights[0].roomId).toBe(living.id)
    expect(Math.abs(lights[0].position.x - 2000)).toBeLessThanOrEqual(100)
    expect(Math.abs(lights[0].position.y - 1500)).toBeLessThanOrEqual(100)
    expect(lights[0].height).toBe(2800 - CEILING_LIGHT_DROP)
    expect(lights[0].area).toBeCloseTo(12_000_000, 0)
  })

  it('an L-shaped room’s light is inside it', () => {
    const l = createPolygonRoom({
      name: 'L',
      points: [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 1000 },
        { x: 1000, y: 1000 },
        { x: 1000, y: 4000 },
        { x: 0, y: 4000 },
      ],
    })
    const [light] = roomLights({ ...createEmptyPlan(), rooms: [l] })
    expect(polygonContainsPoint(l.points, light.position)).toBe(true)
  })

  it('hangs above the eye under a low ceiling, and never in it', () => {
    const attic = {
      ...createRectRoom({
        x: 0,
        y: 0,
        width: 3000,
        depth: 3000,
        name: 'Attic',
      }),
      ceilingHeight: 2200,
    }
    const [light] = roomLights({ ...createEmptyPlan(), rooms: [attic] })
    expect(light.height).toBe(1800)
    const low = { ...attic, ceilingHeight: 1850 }
    expect(roomLights({ ...createEmptyPlan(), rooms: [low] })[0].height).toBe(
      1750,
    )
  })
})

describe('nearestLights', () => {
  const at = (x: number): RoomLight => ({
    roomId: `r${x}`,
    position: { x, y: 0 },
    height: 2000,
    area: 1,
  })
  it('the lights nearest a point, nearest first, at most the count', () => {
    const lights = [at(9000), at(100), at(5000), at(2000), at(-3000)]
    expect(
      nearestLights(lights, { x: 0, y: 0 }, 3).map((light) => light.roomId),
    ).toEqual(['r100', 'r2000', 'r-3000'])
    expect(nearestLights(lights.slice(0, 2), { x: 0, y: 0 }, 4)).toHaveLength(2)
  })
})
