import { describe, expect, it } from 'vitest'
import { LEGAL_DOCUMENTS } from './documents'
import { linkTargetsOf, plainTextOf } from './legalDocument'
import { PLACEHOLDERS } from './placeholders'

const kinds = Object.keys(LEGAL_DOCUMENTS) as Array<
  keyof typeof LEGAL_DOCUMENTS
>

describe('legal documents', () => {
  for (const kind of kinds) {
    const { en, cs } = LEGAL_DOCUMENTS[kind]

    it(`${kind}: the languages have the same sections in the same order`, () => {
      expect(cs.sections.map((section) => section.id)).toEqual(
        en.sections.map((section) => section.id),
      )
      expect(cs.sections.map((section) => section.blocks.length)).toEqual(
        en.sections.map((section) => section.blocks.length),
      )
    })

    it(`${kind}: the languages link to the same pages`, () => {
      expect(linkTargetsOf(cs)).toEqual(linkTargetsOf(en))
    })

    for (const [locale, document] of Object.entries({ en, cs })) {
      it(`${kind} (${locale}): names the operator, the IČO and the contact e-mail`, () => {
        const text = plainTextOf(document)
        for (const placeholder of PLACEHOLDERS)
          expect(text).toContain(placeholder)
      })

      it(`${kind} (${locale}): section anchors are unique and nothing is empty`, () => {
        const ids = document.sections.map((section) => section.id)
        expect(new Set(ids).size).toBe(ids.length)
        for (const section of document.sections) {
          expect(section.heading.trim()).not.toBe('')
          expect(section.blocks.length).toBeGreaterThan(0)
        }
      })
    }
  }

  it('the privacy policy names every key the app keeps in browser storage', () => {
    // Every "moveinly:..." key in the code, so that a new one cannot go unmentioned.
    const sources = import.meta.glob<string>(
      ['/src/features/**/*.ts', '!/src/features/**/*.test.ts'],
      { query: '?raw', import: 'default', eager: true },
    )
    const keys = new Set(
      Object.values(sources).flatMap((source) =>
        [...source.matchAll(/['`](moveinly:[a-z-]+:?)/g)].map(
          (match) => match[1],
        ),
      ),
    )
    expect(keys.size).toBeGreaterThanOrEqual(6)
    for (const document of Object.values(LEGAL_DOCUMENTS.privacy)) {
      const text = plainTextOf(document)
      for (const key of keys) expect(text).toContain(key)
    }
  })
})
