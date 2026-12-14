import { describe, expect, it } from 'vitest'
import { cutOf, piecesIn } from './cut'
import type { PieceWord } from './takes'

const word = (
  piece: number,
  start: number,
  end: number,
  text = 'x',
): PieceWord => ({ piece, start, end, text })

/** Rounded, so the arithmetic of seconds does not matter. */
const rounded = (stretches: { start: number; end: number }[]) =>
  stretches.map(({ start, end }) => [
    Number(start.toFixed(3)),
    Number(end.toFixed(3)),
  ])

describe('piecesIn', () => {
  it('is what is between the silences', () => {
    const silences = [
      { start: 0, end: 1 },
      { start: 2, end: 2.5 },
      { start: 4, end: 5 },
    ]
    expect(piecesIn(silences, 5)).toEqual([
      { start: 1, end: 2 },
      { start: 2.5, end: 4 },
    ])
  })

  it('is all of a recording without silence, and nothing of a silent one', () => {
    expect(piecesIn([], 3)).toEqual([{ start: 0, end: 3 }])
    expect(piecesIn([{ start: 0, end: 3 }], 3)).toEqual([])
  })

  it('leaves out a click', () => {
    const silences = [
      { start: 0, end: 1 },
      { start: 1.05, end: 2 },
    ]
    expect(piecesIn(silences, 3)).toEqual([{ start: 2, end: 3 }])
  })
})

describe('cutOf', () => {
  it('takes a whole piece with a little of the silence around it', () => {
    const pieces = [
      { start: 1, end: 2 },
      { start: 3, end: 4 },
    ]
    const heard = [word(0, 1.1, 1.9), word(1, 3.1, 3.5), word(1, 3.5, 3.9)]
    const cut = cutOf({ from: 1, to: 3 }, heard, pieces)
    expect(rounded(cut.stretches)).toEqual([[2.9, 4.1]])
    expect(cut.tight).toEqual([])
  })

  it('does not reach into the piece next to it when the pause is short', () => {
    const pieces = [
      { start: 1, end: 2 },
      { start: 2.1, end: 3 },
    ]
    const heard = [word(0, 1.1, 1.9), word(1, 2.2, 2.9)]
    expect(rounded(cutOf({ from: 1, to: 2 }, heard, pieces).stretches)).toEqual(
      [[2.05, 3.1]],
    )
  })

  it('keeps a natural pause inside a line and shortens a long one', () => {
    const pieces = [
      { start: 1, end: 2 },
      { start: 2.4, end: 3 },
      { start: 5, end: 6 },
    ]
    const heard = [word(0, 1, 2), word(1, 2.4, 3), word(2, 5, 6)]
    expect(rounded(cutOf({ from: 0, to: 3 }, heard, pieces).stretches)).toEqual(
      [
        [0.9, 3.25],
        [4.75, 6.1],
      ],
    )
  })

  it('cuts out a cough between two sentences of a line', () => {
    const pieces = [
      { start: 1, end: 2 },
      { start: 2.5, end: 2.8 },
      { start: 3.2, end: 4 },
    ]
    const heard = [word(0, 1, 2), word(2, 3.2, 4)]
    expect(rounded(cutOf({ from: 0, to: 2 }, heard, pieces).stretches)).toEqual(
      [
        [0.9, 2.25],
        [3, 4.1],
      ],
    )
  })

  it('cuts between words, and says so, when the speaker did not pause', () => {
    const pieces = [{ start: 1, end: 6 }]
    const heard = [
      word(0, 1, 2, 'blo'),
      word(0, 2.2, 3, 'Tenhle'),
      word(0, 3, 4, 'vejde.'),
      word(0, 4.1, 6, 'Vlož'),
    ]
    const cut = cutOf({ from: 1, to: 3 }, heard, pieces)
    expect(rounded(cut.stretches)).toEqual([[2.1, 4.05]])
    expect(cut.tight).toEqual([
      'no pause between "blo" and "Tenhle"',
      'no pause between "vejde." and "Vlož"',
    ])
  })
})
