import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createWall,
} from '../index'
import { tapeEndAt, tapeTargets } from './tape'

const box = (name: string, x: number, y: number, width = 1000, depth = 600) =>
  createItem({
    kind: 'generic',
    name,
    color: '#cccccc',
    width,
    depth,
    height: 800,
    x,
    y,
  })
const room = {
  ...createRectRoom({ x: 0, y: 0, width: 5000, depth: 4000 }),
  name: 'Kitchen',
}
const table = box('Table', 2500, 2000)
const plan = { ...createEmptyPlan(), rooms: [room], items: [table] }

describe('where an end of the tape goes', () => {
  it('catches a corner before an edge, and an edge before nothing', () => {
    expect(tapeEndAt(plan, null, { x: 2990, y: 1710 }, 50)).toEqual({
      x: 3000,
      y: 1700,
    })
    expect(tapeEndAt(plan, null, { x: 3020, y: 2100 }, 50)).toEqual({
      x: 3000,
      y: 2100,
    })
    expect(tapeEndAt(plan, null, { x: 4000, y: 1000.4 }, 50)).toEqual({
      x: 4000,
      y: 1000,
    })
  })
  it('goes square to the edge it reaches, so it measures the gap', () => {
    // From the table's side to the wall, the pointer a little lower.
    expect(
      tapeEndAt(plan, { x: 3000, y: 2000 }, { x: 4980, y: 2040 }, 50),
    ).toEqual({ x: 5000, y: 2000 })
    // Far from square the pointer's own place on the wall counts.
    expect(
      tapeEndAt(plan, { x: 3000, y: 2000 }, { x: 4980, y: 2900 }, 50),
    ).toEqual({ x: 5000, y: 2900 })
  })
  it('runs straight in the open when it nearly does', () => {
    expect(
      tapeEndAt(plan, { x: 3000, y: 2000 }, { x: 4000, y: 2030 }, 50),
    ).toEqual({ x: 4000, y: 2000 })
  })
})

describe('what a piece is measured to', () => {
  it('gives the four walls, the nearest first, by the gap itself', () => {
    const targets = tapeTargets(plan, table.id)
    expect(targets.map(({ kind, distance }) => [kind, distance])).toEqual([
      ['wall', 1700],
      ['wall', 1700],
      ['wall', 2000],
      ['wall', 2000],
    ])
    expect(targets[0].name).toBe('Kitchen')
  })
  it('puts furniture between them, from side to side', () => {
    const chair = box('Chair', 3600, 2000, 400, 400)
    const targets = tapeTargets({ ...plan, items: [table, chair] }, table.id)
    expect(targets[0]).toMatchObject({
      kind: 'item',
      name: 'Chair',
      distance: 400,
    })
    expect(targets[0].a.x).toBe(3000)
    expect(targets[0].b.x).toBe(3400)
    expect(targets[0].a.y).toBe(targets[0].b.y)
  })
  it('leaves out what it touches, what is behind a wall, and what is not there', () => {
    const touching = box('Chest', 3250, 2000, 500, 600)
    const under = box('Rug', 2500, 2000, 2000, 1400)
    const behind = box('Bed', 6500, 2000)
    const other = createRectRoom({ x: 5100, y: 0, width: 4000, depth: 4000 })
    const names = tapeTargets(
      {
        ...plan,
        rooms: [room, other],
        items: [table, touching, under, behind],
      },
      table.id,
    ).map((target) => target.name)
    expect(names).not.toContain('Chest')
    expect(names).not.toContain('Rug')
    expect(names).not.toContain('Bed')
    expect(tapeTargets(plan, 'nobody')).toEqual([])
  })
  it('measures to a partition that stands in the room', () => {
    const partition = createWall({
      a: { x: 3500, y: 1000 },
      b: { x: 3500, y: 3000 },
    })
    const [first] = tapeTargets({ ...plan, walls: [partition] }, table.id)
    // 100 mm thick: its near face is at 3450.
    expect(first).toMatchObject({ kind: 'partition', distance: 450 })
  })
})
