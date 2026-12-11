import { createFileRoute } from '@tanstack/react-router'
import { legalDocumentOf } from '#/features/legal/documents'
import { LegalPage } from '#/features/legal/components/LegalPage'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { seoHead } from '#/lib/seo'

// Prerendered (`vite.config.ts`): the same for everyone, in each language.
export const Route = createFileRoute('/privacy')({
  head: () => {
    const title = `${legalDocumentOf('privacy', getLocale()).title} · ${m.app_name()}`
    const seo = seoHead({
      path: '/privacy',
      locale: getLocale(),
      title,
      description: m.seo_privacy_description(),
      imageAlt: m.og_image_alt(),
    })
    return { meta: [{ title }, ...seo.meta], links: seo.links }
  },
  component: PrivacyPage,
})

function PrivacyPage() {
  return <LegalPage kind="privacy" />
}
