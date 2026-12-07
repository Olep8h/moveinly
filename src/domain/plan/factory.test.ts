import { describe, expect, it } from 'vitest'
import { polygonArea } from '../geometry/polygon'
import {
  createEmptyPlan,
  createId,
  createPolygonRoom,
  createRectRoom,
  createItem,
  createStructure,
} from './factory'
import { planSchema } from './schema'

describe('createId', () => {
  it('returns distinct non-empty strings', () => {
    const ids = new Set(Array.from({ length: 50 }, createId))
    expect(ids.size).toBe(50)
    expect([...ids].every((id) => id.length > 0)).toBe(true)
  })
})

describe('createEmptyPlan', () => {
  it('returns a valid document with the defaults', () => {
    const plan = createEmptyPlan()
    expect(plan).toEqual({
      schemaVersion: 8,
      units: 'mm',
      ceilingHeight: 2600,
      wallThickness: 150,
      rooms: [],
      walls: [],
      structures: [],
      openings: [],
      items: [],
      products: [],
    })
    expect(planSchema.safeParse(plan).success).toBe(true)
  })

  it('returns independent documents', () => {
    expect(createEmptyPlan().rooms).not.toBe(createEmptyPlan().rooms)
  })
})

describe('createRectRoom', () => {
  it('builds four corners starting at the given one', () => {
    const room = createRectRoom({
      x: 100,
      y: 200,
      width: 4000,
      depth: 3000,
      name: 'Bedroom',
    })
    expect(room.name).toBe('Bedroom')
    expect(room.points.map(({ x, y }) => [x, y])).toEqual([
      [100, 200],
      [4100, 200],
      [4100, 3200],
      [100, 3200],
    ])
    expect(polygonArea(room.points)).toBe(12_000_000)
  })

  it('gives the room and every point a unique id', () => {
    const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
    const ids = [room.id, ...room.points.map((point) => point.id)]
    expect(new Set(ids).size).toBe(5)
    expect(room.name).toBe('')
  })

  it('produces a room the schema accepts, rounding to integer millimetres', () => {
    const room = createRectRoom({
      x: 0.4,
      y: 0.6,
      width: 4000.2,
      depth: 2999.7,
    })
    expect(room.points[2]).toMatchObject({ x: 4001, y: 3000 })
    expect(
      planSchema.safeParse({ ...createEmptyPlan(), rooms: [room] }).success,
    ).toBe(true)
  })
})

describe('createPolygonRoom', () => {
  it('keeps the point order and rounds coordinates', () => {
    const room = createPolygonRoom({
      points: [
        { x: 0.4, y: 0.6 },
        { x: 3000, y: 0 },
        { x: 0, y: 2000 },
      ],
      name: 'Hall',
    })
    expect(room.points.map(({ x, y }) => [x, y])).toEqual([
      [0, 1],
      [3000, 0],
      [0, 2000],
    ])
    expect(new Set(room.points.map((point) => point.id)).size).toBe(3)
    expect(
      planSchema.safeParse({ ...createEmptyPlan(), rooms: [room] }).success,
    ).toBe(true)
  })

  it('does not copy extra properties from the input points', () => {
    const room = createPolygonRoom({
      points: [
        { x: 0, y: 0, id: 'old' } as { x: number; y: number },
        { x: 10, y: 0 },
        { x: 0, y: 10 },
      ],
    })
    expect(room.points[0].id).not.toBe('old')
    expect(Object.keys(room.points[0]).sort()).toEqual(['id', 'x', 'y'])
  })
})

describe('version 3 defaults', () => {
  it('makes an ordinary room, a rectangular item and a column', () => {
    expect(createRectRoom({ x: 0, y: 0, width: 10, depth: 10 }).kind).toBe(
      'room',
    )
    expect(
      createItem({
        kind: 'table',
        name: 'Table',
        x: 0,
        y: 0,
        width: 900,
        depth: 900,
        height: 750,
        color: '#e0cdbf',
        shape: { kind: 'ellipse' },
      }).shape,
    ).toEqual({ kind: 'ellipse' })
    expect(
      createStructure({ x: 10.4, y: 20, width: 300, depth: 300 }),
    ).toMatchObject({
      kind: 'column',
      shape: { kind: 'rect' },
      x: 10,
      y: 20,
      rotation: 0,
    })
  })
})
