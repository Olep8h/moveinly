import { describe, expect, it } from 'vitest'
import { polygonContainsPoint } from '../geometry/polygon'
import {
  createEmptyPlan,
  createPolygonRoom,
  createRectRoom,
} from '../plan/factory'
import { CEILING_LIGHT_DROP, roomLights } from './roomLights'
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
})
