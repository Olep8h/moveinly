import { privacyCs } from './content/privacy.cs'
import { privacyEn } from './content/privacy.en'
import { termsCs } from './content/terms.cs'
import { termsEn } from './content/terms.en'
import type { Locale } from '#/paraglide/runtime'
import type { LegalDocument } from './legalDocument'

/** The legal texts of the app, by page and language. */
export const LEGAL_DOCUMENTS = {
  privacy: { en: privacyEn, cs: privacyCs },
  terms: { en: termsEn, cs: termsCs },
} as const satisfies Record<string, Record<Locale, LegalDocument>>

export type LegalPageKind = keyof typeof LEGAL_DOCUMENTS

export function legalDocumentOf(
  kind: LegalPageKind,
  locale: Locale,
): LegalDocument {
  return LEGAL_DOCUMENTS[kind][locale]
}
