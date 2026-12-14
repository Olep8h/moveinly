import { describe, expect, it, vi } from 'vitest'
import * as domain from '#/domain'
import { CONVERSION_FAILED, generationSummaryOf } from './summary'
import type { Draft } from '#/domain'

const sheet = { width: 1000, height: 800 }

const rect = (x: number, y: number, w: number, h: number) => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
]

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

const twoRooms: Draft['rooms'] = [
  {
    id: null,
    name: 'Living room',
    kind: 'room',
    labelledArea: null,
    contour: rect(100, 100, 300, 300),
  },
  {
    id: null,
    name: 'Bedroom',
    kind: 'room',
    labelledArea: null,
    contour: rect(415, 100, 285, 300),
  },
]

describe('generationSummaryOf', () => {
  it('counts the rooms and openings of the converted plan', () => {
    const summary = generationSummaryOf(
      draftOf({
        rooms: twoRooms,
        openings: [
          {
            type: 'door',
            from: { x: 400, y: 200 },
            to: { x: 415, y: 280 },
            opensInto: 'Bedroom',
            hingeEnd: 'start',
            leaves: 'single',
          },
        ],
      }),
      sheet,
    )
    expect(summary.rooms).toBe(2)
    expect(summary.openings).toBe(1)
    expect(summary.warnings).toEqual([])
  })

  it('keeps the codes the person sees, ours included, never the model’s text', () => {
    const summary = generationSummaryOf(
      draftOf({
        rooms: twoRooms,
        scale: { mmPerPixel: null, source: 'none', evidence: '', readings: [] },
        warnings: [
          { code: 'cut-off', room: null, text: 'The right edge is cut.' },
          { code: 'other', room: null, text: 'Ann’s flat, call 777 123 456' },
        ],
      }),
      sheet,
    )
    expect(summary.warnings).toEqual(['cut-off', 'other', 'no-scale'])
    expect(JSON.stringify(summary)).not.toContain('777')
  })

  it('names a room that could not be placed once per room', () => {
    const summary = generationSummaryOf(
      draftOf({
        rooms: [
          ...twoRooms,
          {
            id: null,
            name: 'Line',
            kind: 'room',
            labelledArea: null,
            contour: [],
          },
          {
            id: null,
            name: 'Dot',
            kind: 'room',
            labelledArea: null,
            contour: [],
          },
        ],
      }),
      sheet,
    )
    expect(summary.rooms).toBe(2)
    expect(summary.warnings).toEqual(['room-left-out', 'room-left-out'])
  })

  it('gives nothing for a sheet that is not a plan', () => {
    expect(
      generationSummaryOf(
        draftOf({ kind: 'not-a-plan', rooms: twoRooms }),
        sheet,
      ),
    ).toEqual({ rooms: 0, openings: 0, warnings: [] })
  })

  it('gives no rooms with the warnings when none could be placed', () => {
    expect(
      generationSummaryOf(draftOf({ kind: 'sketch', rooms: [] }), sheet),
    ).toEqual({ rooms: 0, openings: 0, warnings: ['sketch'] })
  })

  it('falls back to the draft’s own counts when the conversion throws', () => {
    const spy = vi.spyOn(domain, 'fromDraft').mockImplementation(() => {
      throw new Error('boom')
    })
    try {
      expect(
        generationSummaryOf(
          draftOf({
            rooms: twoRooms,
            warnings: [{ code: 'sketch', room: null, text: '' }],
          }),
          sheet,
        ),
      ).toEqual({
        rooms: 2,
        openings: 0,
        warnings: ['sketch', CONVERSION_FAILED],
      })
    } finally {
      spy.mockRestore()
    }
  })
})
