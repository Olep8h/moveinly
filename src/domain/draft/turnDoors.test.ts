import { describe, expect, it } from 'vitest'
import { fromDraft } from './fromDraft'
import { doorSides, turnDoor, turnDoors, turnedOnce } from './turnDoors'
import type { Draft, DraftOpening, DraftRoom } from './schema'
import type { Door } from '../plan/schema'

const room = (id: string, name: string, x1: number, x2: number): DraftRoom => ({
  id,
  name,
  kind: 'room',
  labelledArea: null,
  contour: [
    { x: x1, y: 100 },
    { x: x2, y: 100 },
    { x: x2, y: 400 },
    { x: x1, y: 400 },
  ],
})
const opening = (extra: Partial<DraftOpening>): DraftOpening => ({
  type: 'door',
  from: { x: 408, y: 200 },
  to: { x: 408, y: 280 },
  opensInto: null,
  hingeEnd: null,
  leaves: null,
  ...extra,
})

/** Two rooms side by side, 10 mm a pixel. */
function convert(openings: DraftOpening[]) {
  const draft: Draft = {
    labels: [],
    kind: 'floor-plan',
    levelsOnSheet: 1,
    warnings: [],
    scale: { mmPerPixel: 10, source: 'dimension', evidence: '', readings: [] },
    outline: null,
    rooms: [
      room('r1', 'Living room', 100, 400),
      room('r2', 'Bedroom', 415, 700),
    ],
    openings,
  }
  const result = fromDraft(draft, { width: 1000, height: 800 })
  if (result.status !== 'ok') throw new Error(result.status)
  return result
}

const door: Door = {
  id: 'd1',
  type: 'door',
  host: { kind: 'roomEdge', roomId: 'a', pointId: 'b' },
  offset: 100,
  width: 800,
  height: 2000,
  sillHeight: 0,
  hinge: 'start',
  swing: 'left',
  operation: 'swing',
}

describe('turning a door', () => {
  it('changes the hinges first, then the side, then the hinges, then is back', () => {
    const states = [0, 1, 2, 3, 4].map((turns) => {
      const turned = turnDoor(door, turns)
      return `${turned.hinge} ${turned.swing}`
    })
    expect(states).toEqual([
      'start left',
      'end left',
      'end right',
      'start right',
      'start left',
    ])
  })
  it('changes nothing else of the door', () => {
    expect(turnDoor(door, 2)).toEqual({ ...door, hinge: 'end', swing: 'right' })
  })
  it('counts the turns of each door, and a door turned all the way round stays noted', () => {
    let turns = turnedOnce({}, 3)
    expect(turns).toEqual({ 3: 1 })
    turns = turnedOnce(turnedOnce(turnedOnce(turns, 3), 3), 3)
    expect(turns).toEqual({ 3: 0 })
    expect(turnedOnce(turns, 1)).toEqual({ 1: 1, 3: 0 })
  })
})

describe('the doors of a converted draft', () => {
  it('are named by their place in the draft, also when others were left out', () => {
    const { plan, doors } = convert([
      opening({
        type: 'window',
        from: { x: 200, y: 95 },
        to: { x: 300, y: 95 },
      }),
      // In the middle of a room: no wall there.
      opening({ from: { x: 250, y: 250 }, to: { x: 250, y: 300 } }),
      opening({ opensInto: 'r2', hingeEnd: 'start' }),
      opening({ from: { x: 408, y: 310 }, to: { x: 408, y: 385 } }),
    ])
    expect(doors.map(({ index, guessed }) => ({ index, guessed }))).toEqual([
      { index: 2, guessed: false },
      { index: 3, guessed: true },
    ])
    for (const { openingId } of doors)
      expect(plan.openings.find((o) => o.id === openingId)?.type).toBe('door')
  })
  it('are turned on the plan, the others left as they are', () => {
    const result = convert([
      opening({ opensInto: 'r2', hingeEnd: 'start' }),
      opening({ from: { x: 408, y: 310 }, to: { x: 408, y: 385 } }),
    ])
    const turned = turnDoors(result, { 0: 2 })
    const [first, second] = result.plan.openings
    expect(turned.plan.openings[0]).toEqual(turnDoor(first as Door, 2))
    expect(turned.plan.openings[1]).toBe(second)
    expect(turned.plan.rooms).toBe(result.plan.rooms)
    expect(turnDoors(result, {})).toBe(result)
  })
  it('that were guessed are not counted once turned, and the warning goes with the last', () => {
    const result = convert([
      opening({}),
      opening({ from: { x: 408, y: 310 }, to: { x: 408, y: 385 } }),
    ])
    expect(result.warnings).toContainEqual({ code: 'door-direction', count: 2 })
    const one = turnDoors(result, { 1: 1 })
    expect(one.warnings).toContainEqual({ code: 'door-direction', count: 1 })
    expect(one.doors.map((d) => d.guessed)).toEqual([true, false])
    const both = turnDoors(result, { 0: 0, 1: 1 })
    expect(both.warnings.map((w) => w.code)).not.toContain('door-direction')
  })
  it('say which room they open into and which is behind', () => {
    const { plan } = convert([opening({ opensInto: 'r2', hingeEnd: 'start' })])
    const placed = plan.openings[0] as Door
    const before = doorSides(plan, placed)
    expect([before.into?.name, before.from?.name]).toEqual([
      'Bedroom',
      'Living room',
    ])
    const after = doorSides(plan, turnDoor(placed, 2))
    expect([after.into?.name, after.from?.name]).toEqual([
      'Living room',
      'Bedroom',
    ])
  })
  it('of the front wall have nothing behind them', () => {
    const { plan } = convert([
      opening({
        from: { x: 200, y: 95 },
        to: { x: 290, y: 95 },
        opensInto: 'r1',
        hingeEnd: 'start',
      }),
    ])
    const sides = doorSides(plan, plan.openings[0] as Door)
    expect(sides.into?.name).toBe('Living room')
    expect(sides.from).toBeNull()
  })
})
