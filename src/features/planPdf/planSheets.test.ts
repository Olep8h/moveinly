import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  createOpening,
  createRectRoom,
  openingHostLine,
} from '#/domain'
import { overwriteGetLocale } from '#/paraglide/runtime'
import { planSheets } from './planSheets'
import type { PlanDocument } from '#/domain'
import type { Sheet } from './sheet'

const measure = (text: string, size: number) => text.length * size * 0.55

function flat(): PlanDocument {
  const living = createRectRoom({
    x: 0,
    y: 0,
    width: 5000,
    depth: 4000,
    name: 'Obývací pokoj',
  })
  const bedroom = createRectRoom({ x: 5150, y: 0, width: 3000, depth: 4000 })
  const plan: PlanDocument = {
    ...createEmptyPlan(),
    ceilingHeight: 2650,
    rooms: [living, bedroom],
    items: [
      createItem({
        kind: 'sofa',
        name: 'Pohovka 🛋',
        x: 2500,
        y: 3500,
        width: 2200,
        depth: 900,
        height: 850,
        color: '#aabbcc',
      }),
    ],
  }
  const host = {
    kind: 'roomEdge' as const,
    roomId: living.id,
    pointId: living.points[0].id,
  }
  const line = openingHostLine(plan, host)
  if (!line) throw new Error('no host')
  return { ...plan, openings: [createOpening('window', host, 1000, line)] }
}

const words = (sheet: Sheet) =>
  sheet.shapes.flatMap((shape) => (shape.kind === 'text' ? [shape.text] : []))

const make = (plan: PlanDocument, name = 'Byt Karlín') =>
  planSheets({ name, plan, date: '17. 12. 2026' }, measure)

describe('planSheets', () => {
  it('has the overview first, then a sheet for each room', () => {
    overwriteGetLocale(() => 'cs')
    const sheets = make(flat())
    expect(sheets).toHaveLength(3)
    expect(words(sheets[0])).toEqual(
      expect.arrayContaining([
        'Půdorys',
        '32,00 m² místností · strop 265 cm · Měřítko 1 : 50',
        'Obývací pokoj',
        'Místnost 2',
        // Over the outer walls: 8150 + 2 x 150.
        '845',
        'Byt Karlín · 17. 12. 2026',
        '1 / 3',
      ]),
    )
    expect(words(sheets[2])).toContain('Místnost 2')
  })

  it("writes a room's sizes, its furniture and its window with the sill", () => {
    overwriteGetLocale(() => 'cs')
    const [, living, bedroom] = make(flat())
    expect(words(living)).toEqual(
      expect.arrayContaining([
        // The wall with the window: corner, window, corner, and the whole.
        '100',
        '120',
        '280',
        '500',
        'Pohovka',
        '220 × 90 cm, výška 85 cm',
        'Okno',
        '120 × 140 cm, parapet 90 cm',
      ]),
    )
    expect(words(bedroom)).not.toContain('Nábytek')
  })

  it('draws at the scale it names: 5 m are 100 mm at 1:50', () => {
    overwriteGetLocale(() => 'en')
    const [overview] = make(flat())
    expect(words(overview).join()).toContain('Scale 1 : 50')
    const walls = overview.shapes.flatMap((shape) =>
      shape.kind === 'polygon' ? [shape.points] : [],
    )
    // The first wall of the first room: its inner face.
    const [a, b] = walls[0]
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(100, 6)
  })

  it('keeps every shape on its sheet', () => {
    overwriteGetLocale(() => 'cs')
    for (const sheet of make(flat()))
      for (const shape of sheet.shapes) {
        const points = 'points' in shape ? shape.points : [shape]
        for (const point of points) {
          expect(point.x).toBeGreaterThanOrEqual(5)
          expect(point.x).toBeLessThanOrEqual(sheet.width - 5)
          expect(point.y).toBeGreaterThanOrEqual(5)
          expect(point.y).toBeLessThanOrEqual(sheet.height - 5)
        }
      }
  })

  it('has nothing to print for an empty plan', () => {
    expect(make(createEmptyPlan())).toEqual([])
  })

  it('prints a plan of furniture alone, without rooms', () => {
    expect(make({ ...flat(), rooms: [], openings: [] })).toHaveLength(1)
  })
})
