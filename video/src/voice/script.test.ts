import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { VARIANTS } from '../script/scenes'
import { VO_FILM_IDS, VO_FILMS } from './films'
import { parseScript, spokenText, syllablesIn, wordsOf } from './script'

describe('wordsOf', () => {
  it('takes plain words as they are, punctuation included', () => {
    expect(wordsOf('Vejde se?')).toEqual([
      { spoken: 'Vejde', shown: 'Vejde' },
      { spoken: 'se?', shown: 'se?' },
    ])
  })

  it('keeps the spoken and the written form apart, as one word', () => {
    expect(wordsOf('ve {tři dé|3D}. Za {sto korun|100 Kč}')).toEqual([
      { spoken: 've', shown: 've' },
      { spoken: 'tři dé.', shown: '3D.' },
      { spoken: 'Za', shown: 'Za' },
      { spoken: 'sto korun', shown: '100 Kč' },
    ])
  })

  it('keeps a dash with the word before it', () => {
    expect(wordsOf('byt – tvůj')).toEqual([
      { spoken: 'byt –', shown: 'byt –' },
      { spoken: 'tvůj', shown: 'tvůj' },
    ])
  })

  it('refuses a form left open or empty', () => {
    expect(() => wordsOf('ve {tři dé 3D}')).toThrow('{spoken|shown}')
    expect(() => wordsOf('ve {tři dé|}')).toThrow('{spoken|shown}')
    expect(() => wordsOf('ve {tři dé|3D')).toThrow('{spoken|shown}')
  })
})

describe('parseScript', () => {
  const lines = parseScript(
    [
      '# Film',
      'A note.',
      '## first',
      'Another note.',
      '- One.',
      '',
      '- Two, {tři|3}.',
      '## second',
      '- Four.',
    ].join('\n'),
  )

  it('reads one line per bullet and names it by its place and scene', () => {
    expect(lines.map(({ id, scene }) => [id, scene])).toEqual([
      ['01-first', 'first'],
      ['02-first-2', 'first'],
      ['03-second', 'second'],
    ])
  })

  it('gives the engine the spoken form', () => {
    expect(spokenText(lines[1])).toBe('Two, tři.')
  })

  it('refuses a line outside a scene and a scene named twice', () => {
    expect(() => parseScript('- Lost.')).toThrow('before any scene')
    expect(() => parseScript('## a\n- One.\n## a\n- Two.')).toThrow('twice')
  })
})

describe('the scripts', () => {
  it.each(VO_FILM_IDS)('%s has a line for every scene, in order', (film) => {
    const { script, variant } = VO_FILMS[film]
    const markdown = readFileSync(path.resolve(`vo/${script}.cs.md`), 'utf8')
    const scenes = parseScript(markdown).map((line) => line.scene)
    expect([...new Set(scenes)]).toEqual([...VARIANTS[variant]])
  })
})

describe('syllablesIn', () => {
  it.each([
    ['Za měsíc přebíráš klíče.', 8],
    ['Tenhle gauč blokuje dveře.', 8],
    ['čtvrt u okna', 4],
    ['z e-shopu', 3],
  ])('counts "%s"', (text, syllables) => {
    expect(syllablesIn(text)).toBe(syllables)
  })
})
