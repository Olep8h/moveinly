import { describe, expect, it } from 'vitest'
import { planAreas } from './areas'
import { createEmptyPlan, createRectRoom } from './factory'

describe('planAreas', () => {
  it('is zero for an empty plan', () => {
    expect(planAreas(createEmptyPlan())).toEqual({ indoor: 0, outdoor: 0 })
  })

  it('adds up rooms as indoor area, and balconies, loggias and terraces as outdoor area', () => {
    const room = (
      width: number,
      depth: number,
      kind?: 'balcony' | 'loggia' | 'terrace',
    ) => ({
      ...createRectRoom({ x: 0, y: 0, width, depth }),
      ...(kind ? { kind } : {}),
    })
    const plan = {
      ...createEmptyPlan(),
      rooms: [
        room(4000, 3000),
        room(3000, 3000),
        room(3000, 1200, 'balcony'),
        room(2000, 1500, 'loggia'),
        room(5000, 4000, 'terrace'),
      ],
    }
    // Square millimetres: 12 + 9 m2 inside, 3.6 + 3 + 20 m2 outside.
    expect(planAreas(plan)).toEqual({
      indoor: 21_000_000,
      outdoor: 26_600_000,
    })
  })
})
