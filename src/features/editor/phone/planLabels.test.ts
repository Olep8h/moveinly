import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from '#/domain'
import { planLabels } from './planLabels'
import type { Item, PlanDocument, Room, Viewport } from '#/domain'
import type { PlanLabel } from './planLabels'

// The owner's review of 2026-12-13: a wide flat on a phone, where lengths lay over areas, ran off
// the screen's edge and names were cut short.
const CANVAS = { width: 375, height: 500 }
const VIEW: Viewport = { scale: 0.0243, offsetX: 85, offsetY: 215 }
/** About what Inter takes at 12 px. */
const measure = (text: string) => text.length * 6.6

const room = (
  id: string,
  name: string,
  [x, y, width, depth]: [number, number, number, number],
): Room => ({ ...createRectRoom({ x, y, width, depth }), id, name })

const item = (
  id: string,
  name: string,
  [x, y, width, depth, height]: [number, number, number, number, number],
): Item => ({
  ...createItem({
    kind: id,
    name,
    color: '#fbc1b8',
    ...{ x, y, width, depth, height },
  }),
  id,
})

const FLAT: PlanDocument = {
  ...createEmptyPlan(),
  rooms: [
    {
      ...room('balcony', '', [-2450, 3000, 2300, 900]),
      kind: 'balcony' as const,
    },
    room('r1', 'Room 1', [0, 0, 1800, 3900]),
    room('r2', 'Room 2', [1950, 0, 5300, 3900]),
    room('r3', 'Room 3', [7400, 0, 2000, 3900]),
    room('r4', 'Room 4', [9550, 0, 1500, 5400]),
  ],
  items: [
    item('sofa', 'Sofa, 3-seater', [4600, 3350, 2000, 950, 800]),
    item('rug', 'Rug', [4600, 2100, 2000, 1400, 10]),
  ],
}

const labelsOf = (
  options: Partial<Parameters<typeof planLabels>[0]> = {},
): PlanLabel[] =>
  planLabels({
    plan: FLAT,
    viewport: VIEW,
    canvas: CANVAS,
    selection: null,
    reserved: [],
    measure,
    locale: 'en',
    ...options,
  })
const texts = (labels: PlanLabel[]) =>
  labels.flatMap((label) => label.lines.map((line) => line.text))
const lengths = (labels: PlanLabel[]) =>
  texts(labels).filter((text) => text.endsWith(' cm'))

function expectClear(labels: PlanLabel[], canvas = CANVAS) {
  const boxes = labels.map((label) => ({
    label,
    left: label.x - label.width / 2,
    right: label.x + label.width / 2,
    top: label.y - label.height / 2,
    bottom: label.y + label.height / 2,
  }))
  for (const box of boxes) {
    expect(box.left, box.label.id).toBeGreaterThanOrEqual(0)
    expect(box.top, box.label.id).toBeGreaterThanOrEqual(0)
    expect(box.right, box.label.id).toBeLessThanOrEqual(canvas.width)
    expect(box.bottom, box.label.id).toBeLessThanOrEqual(canvas.height)
  }
  boxes.forEach((a, index) => {
    for (const b of boxes.slice(index + 1))
      expect(
        a.left < b.right &&
          b.left < a.right &&
          a.top < b.bottom &&
          b.top < a.bottom,
        `${a.label.id} over ${b.label.id}`,
      ).toBe(false)
  })
}

describe('planLabels', () => {
  it('writes no lengths while no room is selected', () => {
    const labels = labelsOf()
    expect(lengths(labels)).toEqual([])
    expect(texts(labels)).toEqual(
      expect.arrayContaining(['Room 2', '20.67 m²']),
    )
  })

  it('writes the lengths of the selected room only', () => {
    const labels = labelsOf({ selection: { kind: 'room', id: 'r2' } })
    expect(new Set(lengths(labels))).toEqual(new Set(['530 cm', '390 cm']))
  })

  it('never lays one label over another or past the edge, whatever is selected or however the view is moved', () => {
    const selections = [
      null,
      ...FLAT.rooms.map(({ id }) => ({ kind: 'room' as const, id })),
      ...FLAT.items.map(({ id }) => ({ kind: 'item' as const, id })),
    ]
    for (const selection of selections)
      for (const scale of [0.02, 0.0243, 0.04, 0.09])
        for (const offsetX of [-300, -60, 85])
          expectClear(
            labelsOf({ selection, viewport: { ...VIEW, scale, offsetX } }),
          )
  })

  it('puts a length inside the room when outside it would leave the screen', () => {
    // The last room stands at the right edge of the screen.
    const viewport = { ...VIEW, offsetX: 100 }
    const labels = labelsOf({ selection: { kind: 'room', id: 'r4' }, viewport })
    const edge = viewport.offsetX + (9550 + 1500) * viewport.scale
    expect(edge + 14).toBeGreaterThan(CANVAS.width - 40)
    expect(lengths(labels)).toContain('540 cm')
    expectClear(labels)
  })

  it('keeps clear of what is already written on the plan', () => {
    const reserved = [{ x: 187, y: 262, width: 120, height: 120 }]
    const labels = labelsOf({ reserved })
    expect(texts(labels)).not.toContain('Room 2')
  })

  it('never cuts a name: the whole, its first part, or none', () => {
    expect(texts(labelsOf())).toContain('Sofa')
    // Closer, there is room for all of it.
    const near = { scale: 0.06, offsetX: -100, offsetY: 100 }
    expect(texts(labelsOf({ viewport: near }))).toContain('Sofa, 3-seater')
    // Further away, for nothing.
    const far = { scale: 0.012, offsetX: 100, offsetY: 215 }
    expect(
      texts(labelsOf({ viewport: far })).filter((text) => /Sofa/.test(text)),
    ).toEqual([])
  })
})
