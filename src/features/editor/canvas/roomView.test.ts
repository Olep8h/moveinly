import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createPolygonRoom, createRectRoom } from '#/domain'
import { findRoomAt, rectFromCorners, roomEdgeLabels } from './roomView'

const VIEW = { scale: 0.1, offsetX: 0, offsetY: 0 }

describe('rectFromCorners', () => {
  it('normalises two opposite corners', () => {
    expect(rectFromCorners({ x: 4000, y: 500 }, { x: 1000, y: 3000 })).toEqual({
      x: 1000,
      y: 500,
      width: 3000,
      depth: 2500,
    })
  })
})

describe('findRoomAt', () => {
  const first = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
  const second = createRectRoom({ x: 3000, y: 2000, width: 4000, depth: 3000 })
  const plan = { ...createEmptyPlan(), rooms: [first, second] }

  it('finds the room under a point', () => {
    expect(findRoomAt(plan, { x: 1000, y: 1000 })?.id).toBe(first.id)
    expect(findRoomAt(plan, { x: 6000, y: 4000 })?.id).toBe(second.id)
  })

  it('counts the wall as part of the room', () => {
    expect(findRoomAt(plan, { x: -100, y: 1000 })?.id).toBe(first.id)
    expect(findRoomAt(plan, { x: -200, y: 1000 })).toBeNull()
  })

  it('prefers the room drawn on top where rooms overlap', () => {
    expect(findRoomAt(plan, { x: 3500, y: 2500 })?.id).toBe(second.id)
  })

  it('returns null on empty space', () => {
    expect(findRoomAt(plan, { x: -5000, y: -5000 })).toBeNull()
    expect(findRoomAt(createEmptyPlan(), { x: 0, y: 0 })).toBeNull()
  })
})

describe('roomEdgeLabels', () => {
  const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })

  it('gives one label per edge with its length', () => {
    const labels = roomEdgeLabels(room, 150, VIEW)
    expect(labels.map((label) => label.pointId)).toEqual(
      room.points.map((p) => p.id),
    )
    expect(labels.map((label) => label.lengthMm)).toEqual([
      4000, 3000, 4000, 3000,
    ])
    expect(labels[0].lengthPx).toBeCloseTo(400, 9)
  })

  it('places each label outside the wall, at the middle of the edge', () => {
    const [top, right, bottom, left] = roomEdgeLabels(room, 150, VIEW)
    // Wall is 15 px thick at this scale; the label sits 14 px beyond it.
    expect(top.x).toBeCloseTo(200, 6)
    expect(top.y).toBeCloseTo(-29, 6)
    expect(bottom.y).toBeCloseTo(329, 6)
    // Beside a vertical wall the label is pushed out by half its width too, so the text clears the wall.
    expect(right.x).toBeCloseTo(415 + 14 + 22, 6)
    expect(right.y).toBeCloseTo(150, 6)
    expect(left.x).toBeCloseTo(-15 - 14 - 22, 6)
  })

  it('follows the viewport', () => {
    const [top] = roomEdgeLabels(room, 150, {
      scale: 0.2,
      offsetX: 50,
      offsetY: 100,
    })
    expect(top.x).toBeCloseTo(450, 6)
    expect(top.y).toBeCloseTo(100 - 30 - 14, 6)
  })

  it('uses the thickness override of an edge', () => {
    const thick = {
      ...room,
      points: room.points.map((p, index) =>
        index === 0 ? { ...p, wallThickness: 400 } : p,
      ),
    }
    expect(roomEdgeLabels(thick, 150, VIEW)[0].y).toBeCloseTo(-54, 6)
  })

  it('keeps labels at the middle of walls next to an inside corner', () => {
    const lShape = createPolygonRoom({
      points: [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 2000 },
        { x: 2000, y: 2000 },
        { x: 2000, y: 4000 },
        { x: 0, y: 4000 },
      ],
    })
    for (const candidate of [
      lShape,
      { ...lShape, points: [...lShape.points].reverse() },
    ]) {
      const byLength = roomEdgeLabels(candidate, 150, VIEW).filter(
        (label) => label.lengthMm === 2000,
      )
      const positions = byLength.map((label) => [
        Math.round(label.x),
        Math.round(label.y),
      ])
      // (4000,0)-(4000,2000): right of the wall. (4000,2000)-(2000,2000): below it, at x = 300.
      expect(positions).toContainEqual([415 + 14 + 22, 100])
      expect(positions).toContainEqual([300, 215 + 14])
      expect(positions).toContainEqual([215 + 14 + 22, 300])
      expect(positions).toContainEqual([100, 415 + 14])
    }
  })

  it('returns nothing for a degenerate room', () => {
    const flat = { ...room, points: room.points.map((p) => ({ ...p, y: 0 })) }
    expect(roomEdgeLabels(flat, 150, VIEW)).toEqual([])
  })
})

describe('labels of open edges', () => {
  it('stay outside the room for either drawing direction', () => {
    const viewport = { scale: 0.1, offsetX: 0, offsetY: 0 }
    for (const reversed of [false, true]) {
      const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
      const points = (reversed ? [...room.points].reverse() : room.points).map(
        (point) => ({ ...point, boundary: 'none' as const }),
      )
      for (const label of roomEdgeLabels({ ...room, points }, 150, viewport)) {
        const isInside =
          label.x > 0 && label.x < 400 && label.y > 0 && label.y < 300
        expect(isInside).toBe(false)
      }
    }
  })
})
