import { createFileRoute } from '@tanstack/react-router'
import { legalDocumentOf } from '#/features/legal/documents'
import { LegalPage } from '#/features/legal/components/LegalPage'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

// Prerendered (`vite.config.ts`): the same for everyone, in each language.
export const Route = createFileRoute('/privacy')({
  head: () => ({
    meta: [
      {
        title: `${legalDocumentOf('privacy', getLocale()).title} · ${m.app_name()}`,
      },
    ],
  }),
  component: PrivacyPage,
})

function PrivacyPage() {
  return <LegalPage kind="privacy" />
}
