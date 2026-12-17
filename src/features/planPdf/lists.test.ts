import { describe, expect, it } from 'vitest'
import { flowLists, wrapText } from './lists'
import type { List } from './lists'
import type { SheetShape } from './sheet'

/** Every letter is half as wide as it is high. */
const measure = (text: string, size: number) => text.length * size * 0.5

const words = (shapes: SheetShape[]) =>
  shapes.flatMap((shape) => (shape.kind === 'text' ? [shape.text] : []))

describe('wrapText', () => {
  it('breaks at a space and cuts what does not fit two lines', () => {
    const wrap = (text: string) => wrapText(text, 10, 2, 'regular', measure)
    expect(wrap('short')).toEqual(['short'])
    expect(wrap('corner sofa')).toEqual(['corner', 'sofa'])
    expect(wrap('corner sofa with a chaise')).toEqual(['corner', 'sofa with…'])
    expect(wrap('incomprehensibilities')).toEqual(['incompreh…'])
    expect(wrap('')).toEqual([])
  })
})

const list = (heading: string, count: number): List => ({
  heading,
  rows: Array.from({ length: count }, (_, index) => ({
    mark: String(index + 1),
    look: 'item' as const,
    title: `${heading} ${index + 1}`,
    details: ['200 × 90'],
  })),
})

describe('flowLists', () => {
  const column = (x: number, height: number) => ({
    x,
    y: 10,
    width: 80,
    height,
  })

  it('leaves out an empty list with its heading', () => {
    const [sheet] = flowLists(
      [list('Furniture', 1), list('Doors', 0)],
      [column(0, 100)],
      [column(0, 100)],
      measure,
    )
    expect(words(sheet)).toContain('Furniture')
    expect(words(sheet)).not.toContain('Doors')
  })

  it('goes on to the next sheet and loses no row', () => {
    const sheets = flowLists(
      [list('Furniture', 12)],
      [column(0, 50)],
      [column(0, 50), column(90, 50)],
      measure,
    )
    expect(sheets.length).toBeGreaterThan(1)
    const all = sheets.flatMap(words)
    for (let index = 1; index <= 12; index++)
      expect(all).toContain(`Furniture ${index}`)
    for (const shape of sheets.flat())
      if (shape.kind === 'text') expect(shape.y).toBeLessThanOrEqual(60)
  })

  it('never leaves a heading alone at the foot of a column', () => {
    const [first, second] = flowLists(
      [list('Furniture', 3), list('Doors', 1)],
      [column(0, 7 + 3 * 9.6 + 9)],
      [column(0, 50)],
      measure,
    )
    expect(words(first)).not.toContain('Doors')
    expect(words(second)).toContain('Doors')
  })
})
