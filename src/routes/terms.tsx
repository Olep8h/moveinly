import { createFileRoute } from '@tanstack/react-router'
import { legalDocumentOf } from '#/features/legal/documents'
import { LegalPage } from '#/features/legal/components/LegalPage'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { seoHead } from '#/lib/seo'

// Prerendered (`vite.config.ts`): the same for everyone, in each language.
export const Route = createFileRoute('/terms')({
  head: () => {
    const title = `${legalDocumentOf('terms', getLocale()).title} · ${m.app_name()}`
    const seo = seoHead({
      path: '/terms',
      locale: getLocale(),
      title,
      description: m.seo_terms_description(),
      imageAlt: m.og_image_alt(),
    })
    return { meta: [{ title }, ...seo.meta], links: seo.links }
  },
  component: TermsPage,
})

function TermsPage() {
  return <LegalPage kind="terms" />
}
