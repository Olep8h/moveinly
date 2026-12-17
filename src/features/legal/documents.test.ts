import { describe, expect, it } from 'vitest'
import { LEGAL_DOCUMENTS } from './documents'
import { linkTargetsOf, plainTextOf } from './legalDocument'
import { PLACEHOLDERS } from './placeholders'
import type { EventName } from '#/server/events/names'

/** How the policy names each step it says we note for an account: a new event needs its words here and there. */
const STEP_WORDS: Record<EventName, { en: string; cs: string }> = {
  signed_up: { en: 'signing up', cs: 'registraci' },
  email_confirmed: {
    en: 'confirming your e-mail address',
    cs: 'ověření e-mailové adresy',
  },
  quiz_done: { en: 'finishing the style quiz', cs: 'dokončení kvízu stylu' },
  start_template: {
    en: 'choosing how to start a project (from a template, from a picture or from scratch)',
    cs: 'volbu, jak projekt začít (ze šablony, z obrázku, nebo od nuly)',
  },
  start_picture: { en: 'from a picture', cs: 'z obrázku' },
  start_scratch: { en: 'from scratch', cs: 'od nuly' },
  plan_picture_requested: {
    en: 'asking for “Plan from a picture”',
    cs: 'žádost o „Plán z obrázku“',
  },
  template_created: {
    en: 'making a flat from a template',
    cs: 'vytvoření bytu ze šablony',
  },
  project_created: { en: 'creating a project', cs: 'vytvoření projektu' },
  room_drawn: { en: 'drawing a room', cs: 'nakreslení místnosti' },
  item_added: {
    en: 'adding a piece of furniture',
    cs: 'přidání kusu nábytku',
  },
  product_added_by_link: { en: 'adding a product', cs: 'přidání zboží' },
  product_chosen_from_catalogue: {
    en: 'choosing one from the catalogue',
    cs: 'výběr zboží z katalogu',
  },
  budget_set: { en: 'setting a budget', cs: 'nastavení rozpočtu' },
  budget_applied: {
    en: 'applying a set of products within it',
    cs: 'použití sady zboží v jeho rámci',
  },
  shopping_list_opened: {
    en: 'opening the shopping list',
    cs: 'otevření nákupního seznamu',
  },
  view_3d_opened: { en: 'the 3D view', cs: '3D zobrazení' },
  project_exported: { en: 'exporting a project', cs: 'export projektu' },
  plan_pdf_made: {
    en: 'making a PDF of the plan',
    cs: 'vytvoření PDF půdorysu',
  },
  shop_opened: { en: 'following a “Shop” link', cs: 'odkazu „Obchod“' },
  feedback_sent: { en: 'sending feedback', cs: 'odeslání zpětné vazby' },
  returned: { en: 'coming back on another day', cs: 'návrat v jiný den' },
}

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
      it(`${kind} (${locale}): names the operator, the IČO, the address and the contact e-mail`, () => {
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

  it('names exact periods, not vague ones, and the same notice of changes in both texts', () => {
    const texts = {
      privacyEn: plainTextOf(LEGAL_DOCUMENTS.privacy.en),
      privacyCs: plainTextOf(LEGAL_DOCUMENTS.privacy.cs),
      termsEn: plainTextOf(LEGAL_DOCUMENTS.terms.en),
      termsCs: plainTextOf(LEGAL_DOCUMENTS.terms.cs),
    }
    for (const text of Object.values(texts)) {
      expect(text).not.toMatch(/a few days|několik dní/i)
    }
    // Workers Logs keep 7 days (Cloudflare's documentation, 2026-12-03); screenshots 90 days.
    expect(texts.privacyEn).toContain('7 days')
    expect(texts.privacyCs).toContain('7 dní')
    expect(texts.privacyEn).toContain('90 days')
    expect(texts.privacyCs).toContain('90 dní')
    // Changes are announced 14 days ahead in both texts (owner, 2026-12-03).
    expect(texts.privacyEn).toContain('14 days')
    expect(texts.termsEn).toContain('14 days')
    expect(texts.privacyCs).toContain('14 dní')
    expect(texts.termsCs).toContain('14 dní')
  })

  it('names the transfer mechanism of each provider, without an "or"', () => {
    for (const document of Object.values(LEGAL_DOCUMENTS.privacy)) {
      const text = plainTextOf(document)
      for (const entity of [
        'Cloudflare, Inc.',
        'Neon, LLC',
        'Databricks, Inc.',
        'PLUS FIVE FIVE',
        '2023/1795',
        'Anthropic Ireland, Limited',
        '2021/914',
      ])
        expect(text).toContain(entity)
      expect(text).not.toMatch(
        /Data Privacy Framework\)? or|Data Privacy Framework\)? nebo/,
      )
    }
  })

  it('does not point to the closed EU ODR platform, and names ČOI', () => {
    for (const kind of kinds)
      for (const document of Object.values(LEGAL_DOCUMENTS[kind])) {
        const text = plainTextOf(document)
        expect(text).not.toMatch(/ec\.europa\.eu\/consumers\/odr|\bODR\b/i)
        expect(linkTargetsOf(document).join(' ')).not.toMatch(/odr/i)
      }
    for (const document of Object.values(LEGAL_DOCUMENTS.terms))
      expect(plainTextOf(document)).toContain('www.coi.cz')
  })

  it('keeps the liability that the law does not let be limited (§ 2898)', () => {
    for (const document of Object.values(LEGAL_DOCUMENTS.terms)) {
      const text = plainTextOf(document)
      expect(text).toContain('§ 2898')
      expect(text).not.toMatch(/as it is|tak, jak je/i)
    }
  })

  it('links elsewhere only over https', () => {
    for (const kind of kinds)
      for (const document of Object.values(LEGAL_DOCUMENTS[kind]))
        for (const target of linkTargetsOf(document))
          expect(target).toMatch(/^(\/[a-z]+|https:\/\/[^\s]+)$/)
  })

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

  it('the privacy policy says what its last change was', () => {
    for (const locale of ['en', 'cs'] as const) {
      const { updated, sections } = LEGAL_DOCUMENTS.privacy[locale]
      const changes = sections.find(({ id }) => id === 'changes')
      expect(JSON.stringify(changes)).toContain(`${updated.date}:`)
    }
  })

  it('the privacy policy names every step noted for an account', () => {
    for (const locale of ['en', 'cs'] as const) {
      const text = plainTextOf(LEGAL_DOCUMENTS.privacy[locale])
      for (const [name, words] of Object.entries(STEP_WORDS))
        expect(text, name).toContain(words[locale])
    }
  })
})
