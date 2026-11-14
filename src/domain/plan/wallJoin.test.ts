import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom, createWall } from './factory'
import { joinWallEnd, snapWallAngle, wallFaces } from './wallJoin'

const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const partition = createWall({
  a: { x: 1000, y: 1500 },
  b: { x: 3000, y: 1500 },
})
const plan = { ...createEmptyPlan(), rooms: [room], walls: [partition] }
const faces = wallFaces(plan)

describe('snapWallAngle', () => {
  it('straightens a wall that is nearly horizontal, vertical or at 45 degrees', () => {
    expect(snapWallAngle({ x: 0, y: 0 }, { x: 2000, y: 60 }, 100)).toEqual({
      x: 2000,
      y: 0,
    })
    expect(snapWallAngle({ x: 0, y: 0 }, { x: -40, y: 1500 }, 100)).toEqual({
      x: 0,
      y: 1500,
    })
    const diagonal = snapWallAngle({ x: 0, y: 0 }, { x: 1000, y: 1060 }, 100)
    expect(diagonal.x).toBeCloseTo(diagonal.y, 6)
    expect(diagonal.x).toBeCloseTo(1030, 6)
  })

  it('leaves other angles alone', () => {
    expect(snapWallAngle({ x: 0, y: 0 }, { x: 2000, y: 700 }, 100)).toEqual({
      x: 2000,
      y: 700,
    })
  })

  it('also straightens along and across the wall it starts from', () => {
    // A wall at 30 degrees: square to it is 120 degrees.
    const along = { x: Math.cos(Math.PI / 6), y: Math.sin(Math.PI / 6) }
    const across = { x: -along.y, y: along.x }
    const snapped = snapWallAngle(
      { x: 0, y: 0 },
      { x: across.x * 2000 + along.x * 50, y: across.y * 2000 + along.y * 50 },
      100,
      [along],
    )
    expect(snapped.x).toBeCloseTo(across.x * 2000, 6)
    expect(snapped.y).toBeCloseTo(across.y * 2000, 6)
  })
})

describe('joinWallEnd', () => {
  it('ends a wall exactly on the face it almost reaches, without bending it', () => {
    // From the left wall across the room, stopping 60 mm short of the right wall's inner face.
    expect(
      joinWallEnd(faces, { x: 0, y: 500 }, { x: 3940, y: 500 }, 100),
    ).toEqual({ x: 4000, y: 500 })
    // Or 60 mm past it, inside the wall.
    expect(
      joinWallEnd(faces, { x: 0, y: 500 }, { x: 4060, y: 500 }, 100),
    ).toEqual({ x: 4000, y: 500 })
    // A slanted wall keeps its direction: it is extended, not pulled sideways.
    const slanted = joinWallEnd(
      faces,
      { x: 0, y: 0 },
      { x: 3950, y: 1975 },
      100,
    )
    expect(slanted).toEqual({ x: 4000, y: 2000 })
  })

  it('joins the face of a free wall too', () => {
    // Coming down onto the partition, whose upper face is at y = 1450.
    expect(
      joinWallEnd(faces, { x: 2000, y: 0 }, { x: 2000, y: 1400 }, 100),
    ).toEqual({ x: 2000, y: 1450 })
  })

  it('puts a starting point onto the nearest face', () => {
    expect(joinWallEnd(faces, null, { x: 30, y: 800 }, 100)).toEqual({
      x: 0,
      y: 800,
    })
  })

  it('is null away from every face', () => {
    expect(
      joinWallEnd(faces, { x: 0, y: 500 }, { x: 2000, y: 500 }, 100),
    ).toBeNull()
    expect(joinWallEnd(faces, null, { x: 2000, y: 700 }, 100)).toBeNull()
    expect(
      joinWallEnd(
        wallFaces(plan, partition.id),
        { x: 2000, y: 0 },
        { x: 2000, y: 1400 },
        100,
      ),
    ).toBeNull()
  })
})
