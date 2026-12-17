import { describe, expect, it } from 'vitest'
import { overwriteGetLocale } from '#/paraglide/runtime'
import { groundOf } from './backedText'
import { drawDimension } from './drawDimension'
import { meets } from './meets'
import { sampleFlat } from './planPdf.fixture'
import { placeNumbers } from './placeNumbers'
import { planSheets } from './planSheets'
import { INK } from './sheet'
import type { Point } from '#/domain'
import type { TextShape } from './backedText'
import type { PaperDimension } from './drawDimension'
import type { Sheet, SheetShape } from './sheet'

// About as wide as Inter's figures.
const measure = (text: string, size: number) => text.length * size * 0.62

const numbersIn = (shapes: ReadonlyArray<SheetShape>): TextShape[] =>
  shapes.flatMap((shape) =>
    shape.kind === 'text' && shape.color === INK.dimension ? [shape] : [],
  )

function place(
  lines: PaperDimension[],
  solid: ReadonlyArray<ReadonlyArray<Point>> = [],
) {
  const drawn = lines.map(drawDimension)
  return placeNumbers(
    drawn.flatMap(({ numbers }) => numbers),
    { solid, lines: drawn.flatMap((one) => one.lines) },
    measure,
  )
}

/** Pairs of numbers on a sheet that lie over each other, and numbers that lie over a wall. */
function clashes(sheet: Sheet): string[] {
  const texts = numbersIn(sheet.shapes)
  const walls = sheet.shapes.flatMap((shape) =>
    shape.kind === 'polygon' && shape.fill === INK.wall ? [shape.points] : [],
  )
  return texts.flatMap((text, index) => [
    ...texts
      .slice(index + 1)
      .filter((other) =>
        meets(groundOf(text, measure), groundOf(other, measure)),
      )
      .map((other) => `${text.text} over ${other.text}`),
    ...walls
      .filter((wall) => meets(groundOf(text, measure), wall))
      .map(() => `${text.text} over a wall`),
  ])
}

describe('placeNumbers', () => {
  const line: PaperDimension = {
    start: { x: 0, y: 100 },
    end: { x: 80, y: 100 },
    cuts: [0, 0.25, 0.55, 1],
    texts: ['100', '120', '180'],
    outward: { x: 0, y: -1 },
    offset: 4,
  }

  it('writes each size over the middle of its stretch, away from the wall, with nothing more', () => {
    const shapes = place([line])
    const written = numbersIn(shapes)
    expect(written.map(({ text, x }) => [text, x])).toEqual([
      ['100', 10],
      ['120', 32],
      ['180', 62],
    ])
    expect(written.every(({ y }) => y < 96)).toBe(true)
    expect(shapes.some((shape) => shape.kind === 'line')).toBe(false)
  })

  it('moves numbers wider than their stretch apart, each led back to it', () => {
    const shapes = place([
      { ...line, cuts: [0, 0.015, 0.04, 1], texts: ['5', '15', '380'] },
    ])
    const written = numbersIn(shapes)
    expect(written).toHaveLength(3)
    expect(clashes({ width: 100, height: 200, shapes })).toEqual([])
    expect(shapes.filter((shape) => shape.kind === 'line')).not.toHaveLength(0)
  })

  it('keeps a number off a wall', () => {
    const wall = [
      { x: 0, y: 88 },
      { x: 15, y: 88 },
      { x: 15, y: 95.5 },
      { x: 0, y: 95.5 },
    ]
    const [first] = numbersIn(place([line], [wall]))
    expect(meets(groundOf(first, measure), wall)).toBe(false)
  })
})

describe('the numbers of a whole flat', () => {
  it('lie over no other number and no wall, also in the niche by the hall', () => {
    overwriteGetLocale(() => 'cs')
    const sheets = planSheets(
      { name: 'Byt', plan: sampleFlat(), date: '17. 12. 2026' },
      measure,
    )
    const living = numbersIn(sheets[1].shapes).map(({ text }) => text)
    expect(living).toEqual(expect.arrayContaining(['25', '80', '5', '110']))
    expect(sheets.flatMap(clashes)).toEqual([])
  })
})
