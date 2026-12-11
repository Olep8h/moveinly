import { describe, expect, it } from 'vitest'
import {
  convertDraft,
  draftShapes,
  draftSummary,
  labelPoint,
  scaleFromLine,
} from './draftView'
import { warningLine } from './warningLines'
import type { Draft } from '#/domain'

const sheet = { width: 1000, height: 800 }

/** Two rooms side by side with a door between them and a window, 10 mm per pixel. */
function draftOf(mmPerPixel: number | null): Draft {
  return {
    labels: [],
    kind: 'floor-plan',
    levelsOnSheet: 1,
    warnings: [],
    scale: {
      mmPerPixel,
      source: mmPerPixel === null ? 'none' : 'dimension',
      evidence: '',
      readings: [],
    },
    outline: null,
    rooms: [
      {
        id: null,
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
        id: null,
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
    ],
    openings: [
      {
        type: 'door',
        from: { x: 407, y: 200 },
        to: { x: 407, y: 280 },
        opensInto: null,
        hingeEnd: null,
        leaves: null,
      },
      {
        type: 'window',
        from: { x: 200, y: 95 },
        to: { x: 320, y: 95 },
        opensInto: null,
        hingeEnd: null,
        leaves: null,
      },
    ],
  }
}

describe('the draft converted', () => {
  it('as the draft says, with its scale', () => {
    const { result, scaleRefused } = convertDraft(draftOf(10), sheet, null)
    expect(scaleRefused).toBe(false)
    expect(result).toMatchObject({
      status: 'ok',
      scaleKnown: true,
      mmPerPixel: 10,
    })
  })
  it('without a scale, until the person sets one', () => {
    const before = convertDraft(draftOf(null), sheet, null).result
    expect(before).toMatchObject({ status: 'ok', scaleKnown: false })
    if (before.status === 'ok')
      expect(before.warnings).toContainEqual({ code: 'no-scale' })
    const after = convertDraft(draftOf(null), sheet, 12).result
    expect(after).toMatchObject({
      status: 'ok',
      scaleKnown: true,
      mmPerPixel: 12,
    })
    if (after.status === 'ok')
      expect(after.warnings).not.toContainEqual({ code: 'no-scale' })
  })
  it('refuses a scale no flat could have', () => {
    const { result, scaleRefused } = convertDraft(draftOf(null), sheet, 0.01)
    expect(scaleRefused).toBe(true)
    expect(result).toMatchObject({ status: 'ok', scaleKnown: false })
  })
})

describe('the scale from a marked line', () => {
  it('is the real length over the line in pixels', () => {
    expect(scaleFromLine({ x: 0, y: 0 }, { x: 300, y: 400 }, 5000)).toBeCloseTo(
      10,
    )
  })
  it('refuses a line of no length or a length of none', () => {
    expect(scaleFromLine({ x: 5, y: 5 }, { x: 5, y: 5 }, 5000)).toBeNull()
    expect(scaleFromLine({ x: 0, y: 0 }, { x: 10, y: 0 }, 0)).toBeNull()
  })
})

describe('the preview', () => {
  const converted = convertDraft(draftOf(10), sheet, null).result
  if (converted.status !== 'ok') throw new Error('not converted')
  const { plan, mmPerPixel } = converted

  it('draws the rooms and openings in the sheet pixels', () => {
    const shapes = draftShapes(plan, mmPerPixel)
    expect(shapes.rooms.map((room) => room.name)).toEqual([
      'Living room',
      'Bedroom',
    ])
    for (const point of shapes.rooms[0].floor) {
      expect(point.x).toBeGreaterThan(90)
      expect(point.x).toBeLessThan(420)
    }
    expect(shapes.openings.map((o) => o.type).sort()).toEqual([
      'door',
      'window',
    ])
    const door = shapes.openings.find((o) => o.type === 'door')
    expect(Math.abs((door?.b.y ?? 0) - (door?.a.y ?? 0))).toBeCloseTo(80, -1)
  })
  it('sums it up', () => {
    expect(draftSummary(plan)).toMatchObject({
      rooms: 2,
      doors: 1,
      windows: 1,
      passages: 0,
      outdoor: 0,
    })
    expect(draftSummary(plan).indoor).toBeGreaterThan(17)
    expect(draftSummary(plan).indoor).toBeLessThan(18.5)
  })
  it('puts a label in the middle of the corners', () => {
    expect(
      labelPoint([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 20 },
        { x: 0, y: 20 },
      ]),
    ).toEqual({ x: 5, y: 10 })
  })
})

describe("the model's scale-doubt", () => {
  it("reaches the person in our own words, not the model's", () => {
    const draft = draftOf(10)
    draft.warnings = [
      { code: 'scale-doubt', room: null, text: 'The sizes disagree.' },
    ]
    const { result } = convertDraft(draft, sheet, null)
    if (result.status !== 'ok') throw new Error('no plan')
    expect(result.warnings.map(warningLine)).toContainEqual({
      key: 'scale-doubt',
      used: 'dimension',
      other: null,
      room: null,
    })
    expect(JSON.stringify(result.warnings)).not.toContain('disagree')
  })

  it('goes once the person has set the scale', () => {
    const draft = draftOf(10)
    draft.warnings = [
      { code: 'scale-doubt', room: null, text: 'The sizes disagree.' },
    ]
    draft.scale.readings = [{ source: 'scale-bar', mmPerPixel: 12 }]
    const { result } = convertDraft(draft, sheet, 11)
    if (result.status !== 'ok') throw new Error('no plan')
    expect(result.warnings.map((w) => w.code)).not.toContain('scale-doubt')
  })
})
