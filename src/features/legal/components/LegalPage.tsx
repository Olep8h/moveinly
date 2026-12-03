import { Link } from '@tanstack/react-router'
import { LegalLinks } from '#/components/layout/LegalLinks'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { legalDocumentOf } from '../documents'
import { LegalArticle } from './LegalArticle'
import type { LegalPageKind } from '../documents'

/**
 * The privacy policy or the terms of use, in the page's language. Prerendered (`vite.config.ts`):
 * nothing here may depend on the session or the browser.
 */
export function LegalPage({ kind }: { kind: LegalPageKind }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between py-5">
        <Link
          to="/"
          className="focus-visible:ring-ring rounded-sm text-lg font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          {m.app_name()}
        </Link>
        <LocaleSwitcher />
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 pt-8 pb-16">
        <LegalArticle document={legalDocumentOf(kind, getLocale())} />
      </main>
      <LegalLinks />
    </div>
  )
}
