import { describe, expect, it } from 'vitest'
import { fromDraft } from './fromDraft'
import { scaleDoubt } from './warnings'
import type { Draft, DraftRoom } from './schema'
import type { Point } from '../geometry/vec'

const rect = (x: number, y: number, w: number, h: number): Point[] => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
]

const room = (name: string, contour: Point[], labelledArea: number | null) =>
  ({ id: null, name, kind: 'room', labelledArea, contour }) satisfies DraftRoom

/** At 10 mm a pixel: 300 × 300 px is 9 m², 200 × 300 px is 6 m². */
function draftOf(partial: Partial<Draft>, scale: Partial<Draft['scale']>) {
  return {
    labels: [],
    kind: 'floor-plan',
    levelsOnSheet: 1,
    warnings: [],
    scale: {
      mmPerPixel: 10,
      source: 'area',
      evidence: '',
      readings: [],
      ...scale,
    },
    outline: null,
    rooms: [
      room('Kitchen', rect(100, 100, 300, 300), 9),
      room('Hall', rect(415, 100, 200, 300), 6),
    ],
    openings: [],
    ...partial,
  } satisfies Draft
}

const placed = [
  { name: 'Kitchen', labelledArea: 9, points: rect(1000, 1000, 3000, 3000) },
  { name: 'Hall', labelledArea: 6, points: rect(4150, 1000, 2000, 3000) },
]

describe('scaleDoubt', () => {
  it('names the scale bar against the areas, with the room furthest from its label', () => {
    const draft = draftOf(
      {},
      { readings: [{ source: 'scale-bar', mmPerPixel: 9 }] },
    )
    expect(scaleDoubt(draft, placed, true, 10)).toEqual({
      code: 'scale-doubt',
      used: 'area',
      other: { source: 'scale-bar', percent: -10 },
      room: { name: 'Kitchen', labelled: 9, byScale: 7.3, source: 'scale-bar' },
    })
  })

  it('says nothing when the readings agree within 5% and the model did not doubt', () => {
    const draft = draftOf(
      {},
      { readings: [{ source: 'scale-bar', mmPerPixel: 10.3 }] },
    )
    expect(scaleDoubt(draft, placed, true, 10)).toBeNull()
  })

  it('gives no room for a reading from the areas themselves', () => {
    const draft = draftOf(
      {},
      { source: 'scale-bar', readings: [{ source: 'area', mmPerPixel: 11 }] },
    )
    expect(scaleDoubt(draft, placed, true, 10)).toEqual({
      code: 'scale-doubt',
      used: 'scale-bar',
      other: { source: 'area', percent: 10 },
      room: null,
    })
  })

  it('keeps the model’s doubt without details when there are none', () => {
    const draft = draftOf(
      { warnings: [{ code: 'scale-doubt', room: null, text: 'Hmm.' }] },
      {},
    )
    expect(scaleDoubt(draft, placed, true, 10)).toEqual({
      code: 'scale-doubt',
      used: 'area',
      other: null,
      room: null,
    })
  })

  it('leaves it to no-scale when there is no scale', () => {
    const draft = draftOf(
      { warnings: [{ code: 'scale-doubt', room: null, text: 'Hmm.' }] },
      { mmPerPixel: null, source: 'none' },
    )
    expect(scaleDoubt(draft, placed, false, 10)).toBeNull()
  })
})

describe('fromDraft: one line about the scale', () => {
  const warningsOf = (draft: Draft) => {
    const result = fromDraft(draft, { width: 1000, height: 800 })
    if (result.status !== 'ok') throw new Error(result.status)
    return result.warnings
  }

  it('puts the details where the model said it, once', () => {
    const codes = warningsOf(
      draftOf(
        {
          warnings: [
            { code: 'scale-doubt', room: null, text: 'Bar and areas.' },
            { code: 'cut-off', room: null, text: 'Cut.' },
          ],
        },
        { readings: [{ source: 'scale-bar', mmPerPixel: 8.5 }] },
      ),
    )
    expect(codes[0]).toMatchObject({
      code: 'scale-doubt',
      other: { source: 'scale-bar', percent: -15 },
    })
    expect(codes.filter((w) => w.code === 'scale-doubt')).toHaveLength(1)
  })

  it('adds the doubt itself when a reading disagrees and the model did not say', () => {
    const codes = warningsOf(
      draftOf({}, { readings: [{ source: 'dimension', mmPerPixel: 12 }] }),
    ).map((w) => w.code)
    expect(codes).toContain('scale-doubt')
  })

  it('names the sums instead of a doubt that only the areas back', () => {
    const codes = warningsOf(
      draftOf(
        {},
        {
          source: 'scale-bar',
          mmPerPixel: 12,
          readings: [{ source: 'area', mmPerPixel: 10 }],
        },
      ),
    ).map((w) => w.code)
    expect(codes).toContain('scale-mismatch')
    expect(codes).not.toContain('scale-doubt')
  })

  it('names the sums instead when the areas disagree with the scale and nothing else is known', () => {
    const codes = warningsOf(
      draftOf(
        { warnings: [{ code: 'scale-doubt', room: null, text: 'Hmm.' }] },
        { source: 'scale-bar', mmPerPixel: 12 },
      ),
    ).map((w) => w.code)
    expect(codes).toContain('scale-mismatch')
    expect(codes).not.toContain('scale-doubt')
  })
})
