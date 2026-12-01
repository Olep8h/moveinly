import { createFileRoute } from '@tanstack/react-router'
import { legalDocumentOf } from '#/features/legal/documents'
import { LegalPage } from '#/features/legal/components/LegalPage'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

// Prerendered (`vite.config.ts`): the same for everyone, in each language.
export const Route = createFileRoute('/terms')({
  head: () => ({
    meta: [
      {
        title: `${legalDocumentOf('terms', getLocale()).title} · ${m.app_name()}`,
      },
    ],
  }),
  component: TermsPage,
})

function TermsPage() {
  return <LegalPage kind="terms" />
}
