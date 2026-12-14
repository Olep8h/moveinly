import { describe, expect, it } from 'vitest'
import { alignWords, outOfPauses, recognitionOf } from './align'
import { likeness, plain } from './pairing'
import type { HeardWord } from './pairing'
import { wordsOf } from './script'

/** "0.1 Ahoj 0.5" per word. */
const heard = (...words: [number, string, number][]): HeardWord[] =>
  words.map(([start, text, end]) => ({ start, text, end }))

describe('likeness', () => {
  it('ignores case, accents and punctuation through plain()', () => {
    expect(plain(' Klíče, ')).toBe('klice')
    expect(likeness(plain('Nábytek?'), plain('nabytek'))).toBe(1)
    expect(likeness('gauc', 'kauc')).toBe(0.75)
    expect(likeness('', '')).toBe(1)
  })
})

describe('outOfPauses', () => {
  it('moves the start of a word that begins with the pause before it', () => {
    const words = heard(
      [1.06, 'dveře.', 1.5],
      [1.52, 'Menší', 2.1],
      [2.1, 'už', 2.3],
    )
    const moved = outOfPauses(words, [{ start: 1.55, end: 1.77 }])
    expect(moved.map((word) => word.start)).toEqual([1.06, 1.77, 2.1])
  })
})

describe('alignWords', () => {
  it("keeps the script's spelling and takes the heard times", () => {
    const timed = alignWords(
      wordsOf('Vlož odkaz.'),
      heard([0.1, ' vlož', 0.4], [0.4, ' odkas', 0.9]),
      1,
    )
    expect(timed.map(({ text, start, end }) => [text, start, end])).toEqual([
      ['Vlož', 0.1, 0.4],
      ['odkaz.', 0.4, 0.9],
    ])
  })

  it('puts a missed word between its neighbours', () => {
    const timed = alignWords(
      wordsOf('Tenhle gauč blokuje dveře.'),
      heard([0, 'Tenhle', 0.4], [0.8, 'blokuje', 1.2], [1.2, 'dveře', 1.6]),
      1.6,
    )
    expect(timed[1]).toMatchObject({ text: 'gauč', heard: null, likeness: 0 })
    expect(timed[1].start).toBeCloseTo(0.4)
    expect(timed[1].end).toBeCloseTo(0.8)
  })

  it('shares the time of the word before when there is no gap', () => {
    const timed = alignWords(
      wordsOf('A co nábytek?'),
      heard([0, 'A', 0.3], [0.3, 'nábytek', 1]),
      1,
    )
    expect(timed[0].start).toBe(0)
    expect(timed[1].start).toBeCloseTo(0.1)
    expect(timed[1].end).toBeCloseTo(0.3)
    expect(timed[2].start).toBeCloseTo(0.3)
  })

  it('reads a number heard as digits or as words', () => {
    const script = wordsOf('Vyjde na {čtyřicet osm tisíc|48 000} korun.')
    const digits = alignWords(
      script,
      heard(
        [0, 'Vyjde', 0.4],
        [0.4, 'na', 0.5],
        [0.5, '48', 1],
        [1, '000', 1.5],
        [1.5, 'korun', 2],
      ),
      2,
    )
    const spoken = alignWords(
      script,
      heard(
        [0, 'Vyjde', 0.4],
        [0.4, 'na', 0.5],
        [0.5, 'čtyřicet', 0.9],
        [0.9, 'osm', 1.1],
        [1.1, 'tisíc', 1.5],
        [1.5, 'korun.', 2],
      ),
      2,
    )
    for (const timed of [digits, spoken]) {
      expect(timed[2]).toMatchObject({ text: '48 000', start: 0.5, end: 1.5 })
      expect(recognitionOf(timed)).toMatchObject({ words: 4, recognised: 4 })
    }
  })

  it("reads the script's number words heard as digits, and its digits heard as words", () => {
    const words = alignWords(
      wordsOf('Najde pět místností.'),
      heard([0, 'Najde', 0.4], [0.4, '5', 0.6], [0.6, 'místností', 1]),
      1,
    )
    const digits = alignWords(
      wordsOf('Má 220 centimetrů.'),
      heard(
        [0, 'Má', 0.2],
        [0.2, 'dvě', 0.4],
        [0.4, 'stě', 0.6],
        [0.6, 'dvacet', 0.9],
        [0.9, 'centimetrů', 1.4],
      ),
      1.4,
    )
    expect(recognitionOf(words)).toMatchObject({ words: 3, recognised: 3 })
    expect(digits[1]).toMatchObject({ start: 0.2, likeness: 1 })
  })

  it('shares one heard word between two of the script', () => {
    const timed = alignWords(wordsOf('na to'), heard([0, 'nato', 1]), 1)
    expect(timed.map(({ start, end }) => [start, end])).toEqual([
      [0, 0.5],
      [0.5, 1],
    ])
  })

  it('leaves out words that are not in the script', () => {
    const timed = alignWords(
      wordsOf('Vyfoť ho.'),
      heard(
        [0, 'Vyfoť', 0.4],
        [0.4, 'ho', 0.6],
        [0.6, 'Titulky', 0.8],
        [0.8, 'vytvořil', 1],
      ),
      1,
    )
    expect(timed).toHaveLength(2)
    expect(timed[1].end).toBeCloseTo(0.6)
  })

  it('spreads the whole line when nothing was heard', () => {
    const timed = alignWords(wordsOf('Vyfoť ho.'), [], 1.4)
    expect(timed[0].start).toBe(0)
    expect(timed[1].start).toBeCloseTo(1)
    expect(timed[1].end).toBeCloseTo(1.4)
  })

  it('keeps times in order and within the recording', () => {
    const timed = alignWords(
      wordsOf('jedna dva'),
      heard([0.5, 'jedna', 0.6], [0.4, 'dva', 3]),
      1,
    )
    expect(timed[1].start).toBe(0.5)
    expect(timed[1].end).toBe(1)
  })
})

describe('recognitionOf', () => {
  it('counts the recognised words and names the others', () => {
    const timed = alignWords(
      wordsOf('Menší už se vejde.'),
      heard([0, 'Menší', 0.4], [0.5, 'se', 0.6], [0.6, 'nehne', 1]),
      1,
    )
    expect(recognitionOf(timed)).toEqual({
      words: 4,
      recognised: 2,
      doubtful: [
        { text: 'už', heard: null },
        { text: 'vejde.', heard: 'nehne' },
      ],
    })
  })
})
