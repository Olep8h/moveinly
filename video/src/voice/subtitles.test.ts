import { describe, expect, it } from 'vitest'
import {
  currentWord,
  PAGE_LETTERS,
  pageAt,
  pagesOf,
  scenePages,
  unbroken,
} from './subtitles'
import type { Cue } from './schedule'

const words = (text: string) => text.split(' ').map((each) => ({ text: each }))
const texts = (pages: { text: string }[][]) =>
  pages.map((page) => page.map((word) => word.text).join(' '))

describe('pagesOf', () => {
  it('keeps short sentences together', () => {
    expect(texts(pagesOf(words('Za měsíc klíče. A co nábytek?')))).toEqual([
      'Za měsíc klíče. A co nábytek?',
    ])
  })

  it('starts a page with a sentence that does not fit', () => {
    expect(
      texts(
        pagesOf(words('Tenhle gauč blokuje dveře. Menší už se sem vejde.')),
      ),
    ).toEqual(['Tenhle gauč blokuje dveře.', 'Menší už se sem vejde.'])
  })

  it('cuts a long sentence, after a comma when one is near the middle', () => {
    const pages = texts(
      pagesOf(
        words('Zařiď si celý svůj byt, než se do něj opravdu nastěhuješ.'),
      ),
    )
    expect(pages).toEqual([
      'Zařiď si celý svůj byt,',
      'než se do něj opravdu nastěhuješ.',
    ])
  })

  it('never ends a page with a one-letter word', () => {
    const pages = texts(
      pagesOf(words('dlouhatánská slova a '.repeat(8) + 'konec')),
    )
    expect(pages.length).toBeGreaterThan(3)
    for (const page of pages) expect(page).not.toMatch(/ a$/)
  })

  it('never makes a page too long', () => {
    const pages = texts(pagesOf(words('slovo '.repeat(40).trim())))
    for (const page of pages)
      expect(page.length).toBeLessThanOrEqual(PAGE_LETTERS)
    expect(pages.join(' ')).toBe('slovo '.repeat(40).trim())
  })
})

describe('scenePages', () => {
  const cue: Cue = {
    from: 6,
    durationInFrames: 60,
    line: {
      id: 'a',
      scene: 'a',
      file: 'a.wav',
      seconds: 2,
      words: [
        { text: 'První.', start: 0, end: 0.5 },
        { text: 'Druhá.', start: 1, end: 1.5 },
      ],
    },
  }

  it("puts words in the scene's time", () => {
    const [page] = scenePages([cue])
    expect(page.words.map((word) => word.startMs)).toEqual([200, 1200])
    expect(currentWord(page, 0)).toBe(-1)
    expect(currentWord(page, 900)).toBe(0)
    expect(currentWord(page, 5000)).toBe(1)
  })

  it('shows one page at a time, from the start of the scene to its end', () => {
    const pages = scenePages([cue, { ...cue, from: 66 }])
    expect(pageAt(pages, 0)).toBe(pages[0])
    expect(pageAt(pages, 2099)).toBe(pages[0])
    expect(pageAt(pages, 2100)).toBe(pages[1])
    expect(pageAt(pages, 99_999)).toBe(pages[1])
  })
})

describe('unbroken', () => {
  it('keeps a one-letter word with the next', () => {
    expect(texts(unbroken(words('odkaz z e-shopu a máš')))).toEqual([
      'odkaz',
      'z e-shopu',
      'a máš',
    ])
  })
})
