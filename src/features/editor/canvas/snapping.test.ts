import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createWall,
} from '#/domain'
import { snapOffset, snapTargets } from './snapping'

const NO_TARGETS = { xs: [], ys: [] }

describe('snapTargets', () => {
  const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
  const other = createRectRoom({ x: 6000, y: 0, width: 2000, depth: 2000 })
  const plan = { ...createEmptyPlan(), rooms: [room, other] }

  it('collects the inner corners and the outer wall corners of rooms', () => {
    const targets = snapTargets({ ...plan, rooms: [room] })
    expect(targets.xs).toEqual([-150, 0, 4000, 4150])
    expect(targets.ys).toEqual([-150, 0, 3000, 3150])
  })

  it('leaves out the room being edited', () => {
    const targets = snapTargets(plan, { excludeRoomId: room.id })
    expect(targets.xs).toEqual([5850, 6000, 8000, 8150])
  })

  it('collects the ends and faces of free walls, except the wall being edited', () => {
    const wall = createWall({ a: { x: 100, y: 200 }, b: { x: 100, y: 1700 } })
    const moving = createWall({ a: { x: 900, y: 0 }, b: { x: 900, y: 500 } })
    const targets = snapTargets(
      { ...createEmptyPlan(), walls: [wall, moving] },
      { excludeWallId: moving.id },
    )
    // The wall is 100 mm thick: its faces are 50 mm either side of the centre line.
    expect(targets).toEqual({ xs: [50, 100, 150], ys: [200, 1700] })
  })

  it('collects the corners of furniture, except the item being moved', () => {
    const size = { width: 1000, depth: 600, height: 800 }
    const look = { kind: 'generic', name: 'Box', color: '#cccccc' }
    const still = createItem({ ...look, ...size, x: 500, y: 300 })
    const moving = createItem({ ...look, ...size, x: 5000, y: 5000 })
    const targets = snapTargets(
      { ...createEmptyPlan(), items: [still, moving] },
      { excludeItemId: moving.id },
    )
    expect(targets).toEqual({ xs: [0, 1000], ys: [0, 600] })
  })

  it('offers a place one wall away from a railing or an open side too', () => {
    const balcony = {
      ...room,
      points: room.points.map((point, index) => ({
        ...point,
        boundary: index === 0 ? ('none' as const) : ('railing' as const),
      })),
    }
    const targets = snapTargets({ ...plan, rooms: [balcony] })
    // Railings are 50 mm; the place for a neighbour's wall is 150 mm out, as beside a wall.
    expect(targets.ys).toEqual([-150, 0, 3000, 3050, 3150])
    expect(targets.xs).toEqual([-150, -50, 0, 4000, 4050, 4150])
  })

  it('is empty for an empty plan', () => {
    expect(snapTargets(createEmptyPlan())).toEqual(NO_TARGETS)
  })
})

describe('snapOffset', () => {
  const options = { gridStep: 100, tolerance: 80, targets: NO_TARGETS }

  it('snaps a single point to the grid', () => {
    expect(snapOffset([{ x: 1234, y: -1260 }], options)).toEqual({
      x: -34,
      y: -40,
    })
  })

  it('prefers a target coordinate within tolerance over the grid, per axis', () => {
    const targets = { xs: [4150], ys: [3150] }
    // x is 60 mm from the target (snaps to it); y is 310 mm away (falls back to the grid).
    expect(snapOffset([{ x: 4090, y: 2840 }], { ...options, targets })).toEqual(
      { x: 60, y: -40 },
    )
  })

  it('picks the nearest target', () => {
    const targets = { xs: [4000, 4150], ys: [] }
    expect(snapOffset([{ x: 4100, y: 0 }], { ...options, targets }).x).toBe(50)
  })

  it('aligns whichever point of a group is closest to a target', () => {
    // A 2000 mm wide shape whose right side is 30 mm short of a target at x = 5850.
    const shape = [
      { x: 3820, y: 0 },
      { x: 5820, y: 0 },
    ]
    const offset = snapOffset(shape, {
      ...options,
      targets: { xs: [5850], ys: [] },
    })
    expect(offset).toEqual({ x: 30, y: 0 })
  })

  it('snaps a group to the grid by its first point', () => {
    const shape = [
      { x: 130, y: 260 },
      { x: 2175, y: 260 },
    ]
    expect(snapOffset(shape, options)).toEqual({ x: -30, y: 40 })
  })

  it('only rounds when snapping is off', () => {
    const targets = { xs: [4150], ys: [3150] }
    expect(
      snapOffset([{ x: 4140.4, y: 3149.6 }], {
        ...options,
        targets,
        disabled: true,
      }),
    ).toEqual({ x: expect.closeTo(-0.4, 6), y: expect.closeTo(0.4, 6) })
  })

  it('returns no offset for no points', () => {
    expect(snapOffset([], options)).toEqual({ x: 0, y: 0 })
  })
})
