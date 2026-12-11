import { describe, expect, it } from 'vitest'
import { fromDraft } from './fromDraft'
import { overlapShare } from './overlap'
import { linkedEdges } from '../plan/roomEdges'
import { parsePlan } from '../plan/migrations'
import type { Draft, DraftOpening, DraftRoom } from './schema'
import type { PlanDocument } from '../plan/schema'
import type { Point } from '../geometry/vec'

const picture = { width: 1000, height: 800 }

const rect = (x: number, y: number, w: number, h: number): Point[] => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
]

const room = (
  name: string,
  contour: Point[],
  extra: Partial<DraftRoom> = {},
): DraftRoom => ({
  id: null,
  name,
  kind: 'room',
  labelledArea: null,
  contour,
  ...extra,
})

const opening = (
  type: DraftOpening['type'],
  from: Point,
  to: Point,
  extra: Partial<DraftOpening> = {},
): DraftOpening => ({
  type,
  from,
  to,
  opensInto: null,
  hingeEnd: null,
  leaves: null,
  ...extra,
})

function draftOf(partial: Partial<Draft>): Draft {
  return {
    labels: [],
    kind: 'floor-plan',
    levelsOnSheet: 1,
    warnings: [],
    scale: { mmPerPixel: 10, source: 'dimension', evidence: '', readings: [] },
    outline: null,
    rooms: [],
    openings: [],
    ...partial,
  }
}

function planOf(draft: Draft): PlanDocument {
  const result = fromDraft(draft, picture)
  if (result.status !== 'ok') throw new Error(result.status)
  return result.plan
}

const twoRooms = [
  room('Living room', [
    { x: 100, y: 100 },
    { x: 400, y: 101 },
    { x: 401, y: 400 },
    { x: 100, y: 399 },
  ]),
  room('Bedroom', [
    { x: 416, y: 100 },
    { x: 700, y: 100 },
    { x: 700, y: 400 },
    { x: 415, y: 400 },
  ]),
]

describe('fromDraft', () => {
  it('gives no plan for a sheet that is not a plan', () => {
    expect(fromDraft(draftOf({ kind: 'not-a-plan' }), picture)).toEqual({
      status: 'not-a-plan',
    })
  })

  it('says so when no room could be placed', () => {
    expect(fromDraft(draftOf({ rooms: [] }), picture).status).toBe('no-rooms')
  })

  it('turns a crooked shared wall into one wall the editor moves as one', () => {
    const result = fromDraft(draftOf({ rooms: twoRooms }), picture)
    if (result.status !== 'ok') throw new Error(result.status)
    const { plan } = result
    expect(() => parsePlan(plan)).not.toThrow()
    expect(result.mmPerPixel).toBe(10)
    expect(result.scaleKnown).toBe(true)
    expect(plan.wallThickness).toBe(150)
    const living = plan.rooms[0]
    const right = living.points.find((p) => p.x > 3500)
    expect(right).toBeDefined()
    const linked = linkedEdges(plan, living.id, right?.id ?? '')
    expect(linked.map((edge) => edge.roomId)).toContain(plan.rooms[1].id)
  })

  it('gives every outer wall the exterior thickness', () => {
    const plan = planOf(draftOf({ rooms: twoRooms }))
    const [living] = plan.rooms
    const thick = living.points.filter((p) => p.wallThickness === 300)
    expect(thick).toHaveLength(3)
  })

  it('gives each outer wall the band drawn outside it, out to the outline', () => {
    // 30 px (300 mm) at the left and the top, 50 px (500 mm) at the right and the bottom.
    const plan = planOf(
      draftOf({
        rooms: [room('Kitchen', rect(100, 100, 400, 300))],
        outline: rect(70, 70, 480, 380),
      }),
    )
    const thickness = plan.rooms[0].points.map((p) => p.wallThickness)
    expect(thickness).toEqual([300, 500, 500, 300])
  })

  it('makes a valid plan of two rooms drawn overlapping', () => {
    const plan = planOf(
      draftOf({
        rooms: [
          room('Kitchen', rect(100, 100, 300, 300)),
          room('Hall', rect(390, 100, 200, 300)),
        ],
      }),
    )
    expect(plan.rooms).toHaveLength(2)
    expect(overlapShare(plan.rooms[0].points, plan.rooms[1].points)).toBe(0)
  })

  it('puts a door into the wall it was drawn in, as wide as drawn', () => {
    const result = fromDraft(
      draftOf({
        rooms: twoRooms,
        openings: [
          opening('door', { x: 408, y: 200 }, { x: 408, y: 290 }),
          opening('window', { x: 200, y: 600 }, { x: 320, y: 600 }),
        ],
      }),
      picture,
    )
    if (result.status !== 'ok') throw new Error(result.status)
    expect(result.plan.openings).toHaveLength(1)
    const [door] = result.plan.openings
    expect(door.type).toBe('door')
    expect(door.width).toBe(900)
    expect(result.warnings).toContainEqual({
      code: 'openings-left-out',
      count: 1,
    })
  })

  it('works without a scale: 10 mm a pixel, and says the scale is unknown', () => {
    const result = fromDraft(
      draftOf({
        rooms: twoRooms,
        scale: { mmPerPixel: null, source: 'none', evidence: '', readings: [] },
      }),
      picture,
    )
    if (result.status !== 'ok') throw new Error(result.status)
    expect(result.scaleKnown).toBe(false)
    expect(result.mmPerPixel).toBe(10)
    expect(result.warnings).toContainEqual({ code: 'no-scale' })
  })

  it('takes a scale that makes the sheet absurdly large as unknown', () => {
    const result = fromDraft(
      draftOf({
        rooms: twoRooms,
        scale: {
          mmPerPixel: 5000,
          source: 'dimension',
          evidence: '',
          readings: [],
        },
      }),
      picture,
    )
    if (result.status !== 'ok') throw new Error(result.status)
    expect(result.scaleKnown).toBe(false)
  })

  it('gives a balcony railings away from the house and a thick wall to it', () => {
    const plan = planOf(
      draftOf({
        rooms: [
          room('Living room', rect(100, 100, 400, 300)),
          room('Balcony', rect(100, 440, 400, 120), { kind: 'balcony' }),
        ],
      }),
    )
    const balcony = plan.rooms[1]
    expect(balcony.kind).toBe('balcony')
    expect(balcony.points.map((p) => p.boundary ?? 'wall')).toEqual([
      'wall',
      'railing',
      'railing',
      'railing',
    ])
    expect(balcony.points[0].wallThickness).toBe(400)
  })

  it('passes on the model’s warnings by code, once each, with its text for “other”', () => {
    const result = fromDraft(
      draftOf({
        rooms: twoRooms,
        kind: 'sketch',
        levelsOnSheet: 2,
        warnings: [
          { code: 'height-step', room: 'Living room', text: 'Raised area.' },
          { code: 'other', room: null, text: 'The stairs are cut off.' },
          { code: 'curved-walls', room: null, text: 'Curved wall.' },
          { code: 'curved-walls', room: null, text: 'Another curved wall.' },
          { code: 'scale-doubt', room: null, text: 'The sizes disagree.' },
        ],
      }),
      picture,
    )
    if (result.status !== 'ok') throw new Error(result.status)
    expect(result.warnings).toEqual([
      { code: 'height-step', room: 'Living room' },
      { code: 'other', text: 'The stairs are cut off.' },
      { code: 'curved-walls' },
      { code: 'scale-doubt', used: 'dimension', other: null, room: null },
      { code: 'sketch' },
      { code: 'other-levels' },
    ])
  })

  it('warns about a room whose area differs from its label by more than 10%', () => {
    const result = fromDraft(
      draftOf({
        rooms: [
          room('Kitchen', rect(100, 100, 300, 300), { labelledArea: 7.5 }),
          room('Hall', rect(415, 100, 200, 300), { labelledArea: 6 }),
          room('Bath', rect(630, 100, 200, 300), { labelledArea: 6 }),
        ],
      }),
      picture,
    )
    if (result.status !== 'ok') throw new Error(result.status)
    expect(result.warnings).toContainEqual(
      expect.objectContaining({ code: 'area-mismatch', room: 'Kitchen' }),
    )
    expect(result.warnings).not.toContainEqual(
      expect.objectContaining({ code: 'area-mismatch', room: 'Hall' }),
    )
  })

  it('warns when the labelled areas say the scale is off by more than 5%', () => {
    const result = fromDraft(
      draftOf({
        rooms: [
          room('Kitchen', rect(100, 100, 300, 300), { labelledArea: 7.4 }),
          room('Hall', rect(415, 100, 200, 300), { labelledArea: 5 }),
        ],
      }),
      picture,
    )
    if (result.status !== 'ok') throw new Error(result.status)
    expect(result.warnings).toContainEqual({
      code: 'scale-mismatch',
      percent: 10,
      used: 'dimension',
      labelled: 12.4,
      drawn: 15,
    })
    expect(
      result.warnings.filter((w) => w.code === 'area-mismatch'),
    ).toHaveLength(0)
  })

  it('leaves out a room with crossing sides and places the rest', () => {
    const result = fromDraft(
      draftOf({
        rooms: [
          ...twoRooms,
          room('Bath', [
            { x: 100, y: 500 },
            { x: 300, y: 700 },
            { x: 300, y: 500 },
            { x: 100, y: 700 },
          ]),
        ],
      }),
      picture,
    )
    if (result.status !== 'ok') throw new Error(result.status)
    expect(result.plan.rooms).toHaveLength(2)
    expect(result.warnings).toContainEqual({
      code: 'room-left-out',
      room: 'Bath',
    })
  })

  it('leaves out the smaller of two rooms drawn on top of each other', () => {
    const result = fromDraft(
      draftOf({
        rooms: [
          room('Living room', rect(100, 100, 500, 400)),
          room('Closet', rect(200, 200, 100, 100)),
        ],
      }),
      picture,
    )
    if (result.status !== 'ok') throw new Error(result.status)
    expect(result.plan.rooms.map((r) => r.name)).toEqual(['Living room'])
    expect(result.warnings).toContainEqual({
      code: 'room-left-out',
      room: 'Closet',
    })
  })
})
