import { describe, expect, it } from 'vitest'
import { EXAMPLES, largestIn } from './fitNumbers'
import { TYPICAL_SIZES, rangeText } from './typicalSizes'

const row = (piece: string) => {
  const found = TYPICAL_SIZES.find((size) => size.piece === piece)
  if (!found) throw new Error(`no row ${piece}`)
  return found
}

const within = (value: number, [from, to]: readonly [number, number]) =>
  value >= from && value <= to

describe('the typical sizes, in centimetres', () => {
  it('are ranges of whole centimetres, the smaller first', () => {
    for (const { width, depth } of TYPICAL_SIZES)
      for (const [from, to] of [width, depth]) {
        expect(Number.isInteger(from) && Number.isInteger(to)).toBe(true)
        expect(from).toBeGreaterThan(0)
        expect(from).toBeLessThan(to)
      }
  })

  it('make every bed larger than its standard mattress', () => {
    const beds = TYPICAL_SIZES.filter((size) => size.mattress !== undefined)
    expect(beds.map((bed) => bed.mattress)).toEqual([90, 140, 160, 180])
    for (const { mattress, width, depth } of beds) {
      expect(width[0]).toBeGreaterThan(mattress ?? Infinity)
      expect(depth[0]).toBeGreaterThan(200)
    }
  })

  it('hold the page’s own examples and the table by the room', () => {
    expect(within(EXAMPLES.sofa.depth, row('Pohovka trojmístná').depth)).toBe(
      true,
    )
    expect(
      within(EXAMPLES.bed.width, row('Postel, matrace 160 × 200').width),
    ).toBe(true)
    expect(within(EXAMPLES.table.depth, row('Jídelní stůl pro 4').depth)).toBe(
      true,
    )
    // The questions' corner sofa reaches 170 cm into the room.
    expect(within(170, row('Rohová sedačka').depth)).toBe(true)
    // The shallowest sofa of the table by the room, and its widest bed.
    expect(row('Pohovka dvoumístná').depth[0]).toBe(largestIn(300).sofa)
    expect(row('Postel, matrace 180 × 200').width[1]).toBe(200)
    expect(largestIn(330).bed).toBe('widest')
  })
})

it('writes a range as Czech does, with a no-break space before the unit', () => {
  expect(rangeText([140, 180])).toBe('140–180\u00a0cm')
})
