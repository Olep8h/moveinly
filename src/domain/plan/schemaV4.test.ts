import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from './factory'
import { parsePlan } from './migrations'
import { createOpening, openingHostLine } from './openings'
import { CURRENT_SCHEMA_VERSION } from './schema'
import type { OpeningHost } from './schema'

const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const top: OpeningHost = {
  kind: 'roomEdge',
  roomId: room.id,
  pointId: room.points[0].id,
}
const base = { ...createEmptyPlan(), rooms: [room] }
const line = openingHostLine(base, top)
if (!line) throw new Error('no host line')
const sofa = createItem({
  kind: 'sofa',
  name: 'Sofa',
  x: 2000,
  y: 1500,
  width: 3000,
  depth: 2000,
  height: 850,
  color: '#fbc1b8',
})

describe('plan schema version 4', () => {
  it('is the current version', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(4)
    expect(createEmptyPlan().schemaVersion).toBe(4)
  })

  it('gives every door of a version 3 document a hinged leaf, and keeps the rest', () => {
    const door = createOpening('door', top, 500, line)
    if (door.type !== 'door') throw new Error('not a door')
    const { operation: _operation, ...oldDoor } = door
    const old = {
      ...base,
      schemaVersion: 3,
      openings: [oldDoor],
      items: [sofa],
    }
    const plan = parsePlan(old)
    expect(plan.schemaVersion).toBe(4)
    expect(plan.openings).toEqual([{ ...oldDoor, operation: 'swing' }])
    expect(plan.items).toEqual([sofa])
  })

  it('accepts a passage, sliding and pocket doors', () => {
    const door = createOpening('door', top, 500, line)
    const passage = createOpening('passage', top, 2000, line)
    expect(passage).not.toHaveProperty('hinge')
    expect(passage).toMatchObject({ type: 'passage', sillHeight: 0 })
    const plan = parsePlan({
      ...base,
      openings: [{ ...door, operation: 'sliding' }, passage],
    })
    expect(plan.openings.map((o) => o.type)).toEqual(['door', 'passage'])
    expect(() =>
      parsePlan({ ...base, openings: [{ ...door, operation: 'revolving' }] }),
    ).toThrow()
    expect(() =>
      parsePlan({ ...base, openings: [{ ...passage, hinge: 'start' }] }),
    ).toThrow()
  })

  it('accepts a U-shaped item whose arms and seat leave a notch', () => {
    const u = { ...sofa, shape: { kind: 'u', armWidth: 900, seatDepth: 1000 } }
    expect(parsePlan({ ...base, items: [u] }).items[0].shape).toEqual(u.shape)
    for (const shape of [
      { kind: 'u', armWidth: 1500, seatDepth: 1000 },
      { kind: 'u', armWidth: 900, seatDepth: 2000 },
      { kind: 'u', armWidth: 0, seatDepth: 1000 },
    ])
      expect(() =>
        parsePlan({ ...base, items: [{ ...sofa, shape }] }),
      ).toThrow()
  })

  it('accepts the heights and the flag that say how an item stacks', () => {
    const table = {
      ...sofa,
      height: 750,
      clearanceUnder: 700,
      seatHeight: 450,
      ignoreOverlap: true,
    }
    expect(parsePlan({ ...base, items: [table] }).items[0]).toEqual(table)
    expect(() =>
      parsePlan({
        ...base,
        items: [{ ...sofa, height: 750, clearanceUnder: 750 }],
      }),
    ).toThrow()
    expect(() =>
      parsePlan({
        ...base,
        items: [{ ...sofa, height: 750, seatHeight: 800 }],
      }),
    ).toThrow()
  })
})
