import { describe, expect, it } from 'vitest'
import { fromDraft } from './fromDraft'
import { WIDE_DOOR } from './placeOpenings'
import { openingHostLine, openingSymbol } from '../plan/openings'
import { polygonContainsPoint } from '../geometry/polygon'
import { distance } from '../geometry/vec'
import type { Draft, DraftOpening, DraftRoom } from './schema'
import type { Door, PlanDocument } from '../plan/schema'
import type { Point } from '../geometry/vec'

// Two rooms side by side at 10 mm a pixel, the shared wall at x 400-415 px; a door in it, drawn
// from y 200 (its start) down to y 290.
const rooms: DraftRoom[] = [
  {
    id: 'r1',
    name: 'Living room',
    kind: 'room',
    labelledArea: null,
    contour: [
      { x: 100, y: 100 },
      { x: 400, y: 100 },
      { x: 400, y: 400 },
      { x: 100, y: 400 },
    ],
  },
  {
    id: 'r2',
    name: 'Bedroom',
    kind: 'room',
    labelledArea: null,
    contour: [
      { x: 415, y: 100 },
      { x: 700, y: 100 },
      { x: 700, y: 400 },
      { x: 415, y: 400 },
    ],
  },
]

const door = (extra: Partial<DraftOpening> = {}): DraftOpening => ({
  type: 'door',
  from: { x: 408, y: 200 },
  to: { x: 408, y: 290 },
  opensInto: null,
  hingeEnd: null,
  leaves: null,
  ...extra,
})

function convert(openings: DraftOpening[], draftRooms = rooms) {
  const draft: Draft = {
    labels: [],
    kind: 'floor-plan',
    levelsOnSheet: 1,
    warnings: [],
    scale: { mmPerPixel: 10, source: 'dimension', evidence: '', readings: [] },
    outline: null,
    rooms: draftRooms,
    openings,
  }
  const result = fromDraft(draft, { width: 1000, height: 800 })
  if (result.status !== 'ok') throw new Error(result.status)
  return result
}

/** The door's hinge and the tip of its open leaf, on the plan. */
function leafOf(plan: PlanDocument): { hinge: Point; tip: Point; door: Door } {
  const opening = plan.openings[0]
  if (opening.type !== 'door') throw new Error(opening.type)
  const line = openingHostLine(plan, opening.host)
  if (!line) throw new Error('no host')
  const symbol = openingSymbol(line, opening)
  if (!symbol.leaf) throw new Error('no leaf')
  return { hinge: symbol.leaf[0], tip: symbol.leaf[1], door: opening }
}

const roomNamed = (plan: PlanDocument, name: string) =>
  plan.rooms.find((room) => room.name === name)?.points ?? []

describe('fromDraft: which way a door opens', () => {
  it('opens into the room the draft names, hinged at the end it names', () => {
    const { plan, warnings } = convert([
      door({ opensInto: 'r2', hingeEnd: 'start' }),
    ])
    const { hinge, tip } = leafOf(plan)
    expect(polygonContainsPoint(roomNamed(plan, 'Bedroom'), tip)).toBe(true)
    expect(Math.abs(hinge.y - 2000)).toBeLessThan(100)
    expect(warnings.map((w) => w.code)).not.toContain('door-direction')
  })

  it('opens the other way when the draft says so', () => {
    const { plan } = convert([door({ opensInto: 'r1', hingeEnd: 'end' })])
    const { hinge, tip } = leafOf(plan)
    expect(polygonContainsPoint(roomNamed(plan, 'Living room'), tip)).toBe(true)
    expect(Math.abs(hinge.y - 2900)).toBeLessThan(100)
  })

  it('reads the hinge end along the segment as it was drawn, bottom to top too', () => {
    const { plan } = convert([
      door({
        from: { x: 408, y: 290 },
        to: { x: 408, y: 200 },
        opensInto: 'r2',
        hingeEnd: 'start',
      }),
    ])
    expect(Math.abs(leafOf(plan).hinge.y - 2900)).toBeLessThan(100)
  })

  it('finds the room by its name when the draft gave no ids', () => {
    const { plan, warnings } = convert(
      [door({ opensInto: 'Bedroom', hingeEnd: 'start' })],
      rooms.map((room) => ({ ...room, id: null })),
    )
    const { tip } = leafOf(plan)
    expect(polygonContainsPoint(roomNamed(plan, 'Bedroom'), tip)).toBe(true)
    expect(warnings.map((w) => w.code)).not.toContain('door-direction')
  })

  it('opens a door in an outer wall outwards when the draft says outside', () => {
    const { plan } = convert([
      door({
        from: { x: 100 - 15, y: 200 },
        to: { x: 100 - 15, y: 290 },
        opensInto: 'outside',
        hingeEnd: 'start',
      }),
    ])
    const { tip } = leafOf(plan)
    expect(tip.x).toBeLessThan(1000)
  })

  it('keeps the usual direction and says so when the draft does not tell it', () => {
    const { plan, warnings } = convert([
      door(),
      door({
        from: { x: 408, y: 300 },
        to: { x: 408, y: 390 },
        opensInto: 'r9',
        hingeEnd: 'start',
      }),
    ])
    expect(plan.openings).toHaveLength(2)
    expect(warnings).toContainEqual({ code: 'door-direction', count: 2 })
  })

  it('guesses the hinge only when the room is known but the end is not', () => {
    const { warnings } = convert([door({ opensInto: 'r2' })])
    expect(warnings).toContainEqual({ code: 'door-direction', count: 1 })
  })
})

describe('fromDraft: wide and sliding doors', () => {
  it(`makes a door wider than ${WIDE_DOOR} mm slide, along the room it opens into`, () => {
    const { plan, warnings } = convert([
      door({
        from: { x: 408, y: 120 },
        to: { x: 408, y: 270 },
        opensInto: 'r2',
        leaves: 'double',
      }),
    ])
    const opening = plan.openings[0]
    expect(opening.type === 'door' && opening.operation).toBe('sliding')
    expect(opening.width).toBe(1500)
    expect(warnings.map((w) => w.code)).not.toContain('door-direction')
  })

  it('makes a narrow door slide when the draft says it slides, parked where there is wall', () => {
    const { plan } = convert([
      door({
        from: { x: 408, y: 110 },
        to: { x: 408, y: 190 },
        leaves: 'sliding',
      }),
    ])
    const opening = plan.openings[0]
    if (opening.type !== 'door') throw new Error(opening.type)
    expect(opening.operation).toBe('sliding')
    const line = openingHostLine(plan, opening.host)
    if (!line) throw new Error('no host')
    // The leaf parks beside the opening on the side with more of the wall.
    const before = opening.offset
    const after = line.length - opening.offset - opening.width
    expect(opening.hinge).toBe(before >= after ? 'start' : 'end')
  })

  it('keeps a narrow double door as one leaf opening the named way, with no warning', () => {
    const { plan, warnings } = convert([
      door({ opensInto: 'r1', leaves: 'double' }),
    ])
    const { tip, door: placed } = leafOf(plan)
    expect(placed.operation).toBe('swing')
    expect(polygonContainsPoint(roomNamed(plan, 'Living room'), tip)).toBe(true)
    expect(warnings.map((w) => w.code)).not.toContain('door-direction')
  })

  it('keeps every door as wide as drawn', () => {
    const { plan } = convert([door({ opensInto: 'r1', hingeEnd: 'start' })])
    const { hinge, tip } = leafOf(plan)
    expect(Math.round(distance(hinge, tip))).toBe(900)
  })
})

describe('fromDraft: a wide door without a scale', () => {
  it('stays one leaf while the sizes are not known', () => {
    const draft: Draft = {
      labels: [],
      kind: 'floor-plan',
      levelsOnSheet: 1,
      warnings: [],
      scale: { mmPerPixel: null, source: 'none', evidence: '', readings: [] },
      outline: null,
      rooms,
      openings: [
        door({
          from: { x: 408, y: 120 },
          to: { x: 408, y: 270 },
          opensInto: 'r2',
          hingeEnd: 'start',
        }),
      ],
    }
    const result = fromDraft(draft, { width: 1000, height: 800 })
    if (result.status !== 'ok') throw new Error(result.status)
    const opening = result.plan.openings[0]
    expect(opening.type === 'door' && opening.operation).toBe('swing')
  })
})
