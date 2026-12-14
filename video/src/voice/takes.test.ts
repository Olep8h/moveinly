import { describe, expect, it } from 'vitest'
import { parseScript } from './script'
import { chooseTakes } from './takes'
import type { PieceWord } from './takes'

const script = parseScript(`
## a1-hook
- Za měsíc přebíráš klíče. A co nábytek?
## fit-check
- Tenhle gauč blokuje dveře. Menší už se vejde.
## three-d
- A pak se na to podívej ve {tři dé|3D}.
## end-card
- {Múvinly|moveinly}. Zařiď byt dřív, než se nastěhuješ.
`)
const [hook, fit, threeD, end] = script

/** Every argument is a piece between two pauses; a word takes 0.3 s, a pause 1 s. */
function heard(...pieces: string[]): PieceWord[] {
  let at = 0
  return pieces.flatMap((text, piece) => {
    at += 1
    return text.split(' ').map((word) => {
      const start = at
      at += 0.3
      return { text: word, piece, start, end: at }
    })
  })
}

const HOOK = 'Za měsíc přebíráš klíče. A co nábytek?'
const FIT = 'Tenhle gauč blokuje dveře. Menší už se vejde.'
const THREE_D = 'A pak se na to podívej ve 3D.'
const END = 'Muvinli. Zařiď byt dřív, než se nastěhuješ.'

const said = (words: PieceWord[], take?: { from: number; to: number }) =>
  take &&
  words
    .slice(take.from, take.to)
    .map((word) => word.text)
    .join(' ')

describe('chooseTakes', () => {
  it('finds every line of a clean recording', () => {
    const words = heard(
      HOOK,
      'Tenhle gauč blokuje dveře.',
      'Menší už se vejde.',
      THREE_D,
      END,
    )
    const { takes, problems, notes } = chooseTakes(script, words)
    expect(problems).toEqual([])
    expect(notes).toEqual(['04-end-card: "moveinly." was heard as "Muvinli."'])
    expect(takes.map((take) => said(words, take))).toEqual([
      HOOK,
      FIT,
      THREE_D,
      END,
    ])
  })

  it('takes the last whole take of a repeated line', () => {
    const words = heard(FIT, FIT, FIT)
    const { takes } = chooseTakes([fit], words)
    expect(takes[0]).toMatchObject({ from: 16, to: 24 })
  })

  it('leaves out a line said wrongly before it was repeated', () => {
    const words = heard(HOOK, 'Tenhle gauč blokuje okno.', FIT, THREE_D, END)
    const { takes, problems } = chooseTakes(script, words)
    expect(problems).toEqual([])
    expect(takes[1]).toMatchObject({ from: 11, to: 19 })
  })

  it('leaves out a false start, with a pause after it or without one', () => {
    for (const words of [
      heard(HOOK, 'Tenhle gauč blo', FIT, THREE_D, END),
      heard(HOOK, `Tenhle gauč blo ${FIT}`, THREE_D, END),
    ]) {
      const { takes, problems } = chooseTakes(script, words)
      expect(problems).toEqual([])
      expect(takes[1]).toMatchObject({ from: 10, to: 18 })
    }
  })

  it('finds a line repeated at the end of the recording, out of order', () => {
    const words = heard(FIT, THREE_D, END, FIT)
    const { takes, problems } = chooseTakes([fit, threeD, end], words)
    expect(problems).toEqual([])
    expect(takes[0]).toMatchObject({ from: 23, to: 31 })
  })

  it('bears small misrecognitions, joined words and a missed little one', () => {
    const words = heard(
      'Za měsíc přebíráž klíče a co nábitek',
      'Tenhle kauč blokuje dveře. Menší se vejde.',
      'A pak se nato podívej ve tři dé.',
      'Múvin ly zařit byt dřív než se nastěhuješ',
    )
    const { takes, problems, notes } = chooseTakes(script, words)
    expect(problems).toEqual([])
    expect(takes).toHaveLength(4)
    expect(notes.join('\n')).toContain('"už"')
  })

  it('reads numbers either way', () => {
    const lines = parseScript('## reading\n- Našla pět místností a sedm oken.')
    const words = heard('Našla 5 místností a 7 oken.')
    expect(chooseTakes(lines, words).problems).toEqual([])
  })

  it('ignores what recognition makes up from a noise', () => {
    const words = heard(HOOK, 'Titulky vytvořil JohnyX.', FIT)
    const { takes, problems } = chooseTakes([hook, fit], words)
    expect(problems).toEqual([])
    expect(takes[1]).toMatchObject({ from: 10, to: 18 })
  })

  it('names a line that is missing, and what was heard instead', () => {
    const words = heard(
      HOOK,
      'Tenhle gauč blokuje okno. Menší už se vejde.',
      THREE_D,
    )
    const { problems } = chooseTakes(script, words)
    expect(problems).toHaveLength(2)
    expect(problems[0]).toContain('02-fit-check')
    expect(problems[0]).toContain(
      'Tenhle gauč blokuje dveře. Menší už se vejde.',
    )
    expect(problems[0]).toContain(
      'Tenhle gauč blokuje okno. Menší už se vejde.',
    )
    expect(problems[0]).toContain(
      '"dveře." not heard; also heard inside it: "okno."',
    )
    expect(problems[1]).toContain('04-end-card')
    expect(problems[1]).toContain('nothing like it')
  })

  it('refuses a line of which only a part was repeated: the mistake would stay in', () => {
    const words = heard(
      'Tenhle gauč blokuje dveře.',
      'Menší už se nehne.',
      'Menší už se vejde.',
    )
    const { problems } = chooseTakes([fit], words)
    expect(problems[0]).toContain('02-fit-check')
    expect(problems[0]).toContain('"vejde." was heard as "nehne."')
  })

  it('refuses it too when the mistake could pass for a misheard word', () => {
    const words = heard(
      'Tenhle gauč blokuje dveře. Menší už se nejde.',
      'Menší už se vejde.',
    )
    const { problems } = chooseTakes([fit], words)
    expect(problems[0]).toContain('not repeated whole')
    expect(problems[0]).toContain('"vejde." was heard as "nejde."')
    expect(chooseTakes([fit], words, ['02-fit-check']).problems).toEqual([])
  })

  it('refuses a line whose end is missing', () => {
    const { problems } = chooseTakes([fit], heard('Tenhle gauč blokuje dveře.'))
    expect(problems[0]).toContain('"Menší", "už", "se", "vejde." not heard')
  })

  it('shows how far a line got, not the words of the lines after it', () => {
    const words = heard('Tenhle gauč blokuje okno.', THREE_D, END)
    const { problems } = chooseTakes([fit, threeD, end], words)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('"Tenhle gauč blokuje" (at 0:01.0)')
  })

  it('refuses a word put into a line', () => {
    const { problems } = chooseTakes(
      [fit],
      heard('Tenhle gauč ehm blokuje dveře. Menší už se vejde.'),
    )
    expect(problems[0]).toContain('"ehm"')
  })

  it('takes the nearest take of a line that was listened to and accepted', () => {
    const words = heard('Tenhle gauč ehm blokuje dveře. Menší už se vejde.')
    const { takes, problems, notes } = chooseTakes([fit], words, [
      '02-fit-check',
    ])
    expect(problems).toEqual([])
    expect(takes[0]).toMatchObject({ from: 0, to: 9 })
    expect(notes[0]).toContain('accepted')
  })

  it('refuses to accept a line the script does not have, or one never heard', () => {
    expect(() => chooseTakes([fit], heard(FIT), ['fit'])).toThrow(
      '02-fit-check',
    )
    const { problems } = chooseTakes([fit], heard('Dobrý den.'), [
      '02-fit-check',
    ])
    expect(problems).toHaveLength(1)
  })

  it('says when a later attempt was not whole and an earlier one is used', () => {
    const words = heard(FIT, 'Tenhle gauč blokuje dveře. Menší už se nehne.')
    const { takes, problems, notes } = chooseTakes([fit], words)
    expect(problems).toEqual([])
    expect(takes[0]).toMatchObject({ from: 0, to: 8 })
    expect(notes[0]).toContain('later')
  })

  it('gives a short line its own words, not those inside a longer one', () => {
    const lines = parseScript(`
## one
- Zkontroluj ho.
## two
- Vyfoť ho, zkontroluj ho a uprav.
`)
    const words = heard('Zkontroluj ho.', 'Vyfoť ho, zkontroluj ho a uprav.')
    const { takes, problems } = chooseTakes(lines, words)
    expect(problems).toEqual([])
    expect(takes.map(({ from, to }) => [from, to])).toEqual([
      [0, 2],
      [2, 8],
    ])
  })

  it('has nothing to say of an empty recording but that every line is missing', () => {
    expect(chooseTakes(script, []).problems).toHaveLength(4)
  })
})
