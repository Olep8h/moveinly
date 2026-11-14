import { describe, expect, it } from 'vitest'
import { edgesAgainstOtherRooms } from './adjacency'
import { createEmptyPlan, createRectRoom } from './factory'

describe('edgesAgainstOtherRooms', () => {
  // A 4 x 3 m room, and a 4 x 1.2 m space below it, one wall thickness (150 mm) away.
  const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
  const balcony = createRectRoom({ x: 0, y: 3150, width: 4000, depth: 1200 })
  const plan = { ...createEmptyPlan(), rooms: [room, balcony] }

  it('finds the side that lies against the wall of another room', () => {
    // The top side of the balcony (its first edge) is on the outer face of the room's bottom wall.
    expect([...edgesAgainstOtherRooms(plan, balcony.id)]).toEqual([
      balcony.points[0].id,
    ])
  })

  it('works whichever way the room was drawn', () => {
    const reversed = { ...balcony, points: [...balcony.points].reverse() }
    // Reversed, the edge between the same two corners starts at the old second point.
    expect([
      ...edgesAgainstOtherRooms(
        { ...plan, rooms: [room, reversed] },
        balcony.id,
      ),
    ]).toEqual([balcony.points[1].id])
  })

  it('finds nothing for a room that stands apart, or alone', () => {
    const apart = createRectRoom({ x: 0, y: 5000, width: 4000, depth: 1200 })
    expect(
      edgesAgainstOtherRooms({ ...plan, rooms: [room, apart] }, apart.id).size,
    ).toBe(0)
    expect(
      edgesAgainstOtherRooms({ ...plan, rooms: [balcony] }, balcony.id).size,
    ).toBe(0)
    expect(edgesAgainstOtherRooms(plan, 'missing').size).toBe(0)
  })

  it('does not count a side that only touches the corner of a neighbour', () => {
    const beside = createRectRoom({
      x: 4150,
      y: 3150,
      width: 2000,
      depth: 1200,
    })
    expect(
      edgesAgainstOtherRooms({ ...plan, rooms: [room, beside] }, beside.id)
        .size,
    ).toBe(0)
  })

  it('finds the side against a thin wall too', () => {
    // The room's bottom wall is 60 mm on that edge; the balcony sits right under it.
    const thin = {
      ...room,
      points: room.points.map((point, index) =>
        index === 2 ? { ...point, wallThickness: 60 } : point,
      ),
    }
    const close = createRectRoom({ x: 0, y: 3060, width: 4000, depth: 1200 })
    expect([
      ...edgesAgainstOtherRooms({ ...plan, rooms: [thin, close] }, close.id),
    ]).toEqual([close.points[0].id])
  })
})
