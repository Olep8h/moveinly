import { describe, expect, it } from 'vitest'
import { turnDoors } from '#/domain'
import { doorAt, doorTarget, draftDoors } from './draftDoors'
import { convertDraft } from './draftView'
import type { Draft, DoorTurns } from '#/domain'

const sheet = { width: 1000, height: 800 }
const square = (x1: number, x2: number) => [
  { x: x1, y: 100 },
  { x: x2, y: 100 },
  { x: x2, y: 400 },
  { x: x1, y: 400 },
]
/** A living room and a bedroom: a door between them, and the front door in the living room's top wall. */
const draft: Draft = {
  labels: [],
  kind: 'floor-plan',
  levelsOnSheet: 1,
  warnings: [],
  scale: { mmPerPixel: 10, source: 'dimension', evidence: '', readings: [] },
  outline: null,
  rooms: [
    {
      id: 'r1',
      name: 'Living room',
      kind: 'room',
      labelledArea: null,
      contour: square(100, 400),
    },
    {
      id: 'r2',
      name: 'Bedroom',
      kind: 'room',
      labelledArea: null,
      contour: square(415, 700),
    },
  ],
  openings: [
    {
      type: 'door',
      from: { x: 408, y: 200 },
      to: { x: 408, y: 280 },
      opensInto: 'r2',
      hingeEnd: 'start',
      leaves: 'single',
    },
    {
      type: 'door',
      from: { x: 200, y: 95 },
      to: { x: 280, y: 95 },
      opensInto: null,
      hingeEnd: null,
      leaves: null,
    },
  ],
}
function doorsOf(turns: DoorTurns) {
  const { result } = convertDraft(draft, sheet, null)
  if (result.status !== 'ok') throw new Error(result.status)
  const turned = turnDoors(result, turns)
  return draftDoors(turned.plan, turned.doors, turned.mmPerPixel)
}

describe('the doors drawn over the sheet', () => {
  it('say the rooms they join, the one they open into and where their hinges are', () => {
    const [inner, front] = doorsOf({})
    expect(inner).toMatchObject({
      index: 0,
      unsure: false,
      rooms: ['Living room', 'Bedroom'],
      into: 'Bedroom',
      end: 'top',
    })
    expect(front).toMatchObject({ index: 1, unsure: true })
    expect(front.rooms).toEqual(['Living room', null])
  })
  it('go through the four ways; the gap and the names stay', () => {
    const ways = [0, 1, 2, 3].map((turns) => doorsOf({ 0: turns })[0])
    expect(ways.map((door) => `${door.into} ${door.end}`)).toEqual([
      'Bedroom top',
      'Bedroom bottom',
      'Living room bottom',
      'Living room top',
    ])
    for (const door of ways) {
      expect([door.a, door.b]).toEqual([ways[0].a, ways[0].b])
      expect(door.rooms).toEqual(['Living room', 'Bedroom'])
      // The leaf hangs on the side it opens to.
      expect(door.leaf[1].x > door.a.x).toBe(door.into === 'Bedroom')
    }
  })
  it('are sure once turned', () => {
    expect(doorsOf({ 1: 1 })[1].unsure).toBe(false)
  })
})

describe('the door a press means', () => {
  const upper = { name: 'upper', a: { x: 0, y: 0 }, b: { x: 0, y: 30 } }
  const lower = { name: 'lower', a: { x: 0, y: 40 }, b: { x: 0, y: 70 } }
  const at = (x: number, y: number, reach = 22) =>
    doorAt([upper, lower], { x, y }, reach)?.name ?? null

  it('is the nearest one where their areas meet, in whichever order they are', () => {
    expect(at(0, 34)).toBe('upper')
    expect(at(0, 36)).toBe('lower')
    expect(at(15, 36)).toBe('lower')
    expect(doorAt([lower, upper], { x: 15, y: 34 }, 22)?.name).toBe('upper')
  })
  it('reaches as far as asked, and at least as far as the door is wide', () => {
    expect(at(-30, 10)).toBe('upper')
    expect(at(-31, 10)).toBeNull()
    expect(at(-40, 10, 44)).toBe('upper')
    expect(at(0, -20)).toBe('upper')
  })
  it('is none where there are no doors', () => {
    expect(doorAt([], { x: 0, y: 0 }, 22)).toBeNull()
  })
})

describe("a door's target", () => {
  it('is as high and as wide as asked around a narrow gap, also in a slanted wall', () => {
    for (const b of [
      { x: 10, y: 0 },
      { x: 0, y: 10 },
      { x: 6, y: 8 },
    ]) {
      const [p, q, r] = doorTarget({ a: { x: 0, y: 0 }, b }, 22)
      expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeCloseTo(44)
      expect(Math.hypot(r.x - q.x, r.y - q.y)).toBeCloseTo(44)
    }
  })
  it('is never shorter than the gap', () => {
    const [p, q] = doorTarget({ a: { x: 0, y: 0 }, b: { x: 100, y: 0 } }, 22)
    expect(q.x - p.x).toBeCloseTo(100)
  })
})
