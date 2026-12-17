import { SiteHeader } from '#/components/layout/SiteHeader'
import { ProjectsLink } from '#/components/layout/ProjectsLink'
import { createFileRoute } from '@tanstack/react-router'

import { GuideLinks } from '#/components/layout/GuideLinks'
import { LegalLinks } from '#/components/layout/LegalLinks'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { FeedbackButton } from '#/features/feedback/components/FeedbackButton'
import { EARLY_STEP_SCRIPT } from '#/features/home/earlyStep'
import { HomeStepper } from '#/features/home/HomeStepper'
import { GUEST_MARK_SCRIPT } from '#/features/home/guestMark'
import { ONE_BUTTON_SCRIPT } from '#/features/home/oneButtonMark'
import { REVEAL_MARK_SCRIPT } from '#/features/home/reveal/revealMark'
import { homeStructuredData, jsonLdText } from '#/features/home/structuredData'
import { prerenderedHome } from '#/lib/prerendered'
import { appOrigin, siteUrl } from '#/lib/site'
import { seoHead } from '#/lib/seo'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

// Prerendered (`vite.config.ts`): its first HTML is the same for everyone. What depends on the
// session (the logo's link, the buttons under the steps) changes in the browser, in place; the
// script in the head shows a guest's buttons from the first paint (`guestMark.ts`); another
// starts the overview's reveal once per visit (`revealMark.ts`), and one keeps a tap on a step made
// before the page is alive (`earlyStep.ts`).
/** The value Seznam Webmaster issued for moveinly.app; it is not issued again. */
const SEZNAM_WMT = '1Whdnm9zEauOafHz3IlucGmmmYWsPJsZ'

export const Route = createFileRoute('/')({
  head: () => {
    const title = m.seo_home_title()
    const seo = seoHead({
      path: '/',
      locale: getLocale(),
      title,
      description: m.seo_home_description(),
      imageAlt: m.og_image_alt(),
    })
    return {
      meta: [
        { title },
        ...seo.meta,
        // Seznam Webmaster's proof that the site is ours (owner, 2026-12-11): a one-time value, kept as it is.
        { name: 'seznam-wmt', content: SEZNAM_WMT },
      ],
      links: seo.links,
      scripts: [
        {
          type: 'application/ld+json',
          children: jsonLdText(
            homeStructuredData({
              locale: getLocale(),
              url: siteUrl(prerenderedHome[getLocale()], appOrigin()),
              description: m.seo_home_description(),
              origin: appOrigin(),
            }),
          ),
        },
        { children: GUEST_MARK_SCRIPT },
        { children: ONE_BUTTON_SCRIPT },
        { children: REVEAL_MARK_SCRIPT },
        { children: EARLY_STEP_SCRIPT },
      ],
    }
  },
  component: Home,
})

function Home() {
  return (
    <div className="mx-auto max-w-[1180px] px-6">
      {/* The stage fills the first screen; the legal links start below it, so the text above them
          settling when Inter arrives never moves them in view (e2e/font-swap.spec.ts). */}
      <div className="flex min-h-dvh flex-col">
        <SiteHeader
          nav={<ProjectsLink />}
          tools={
            <>
              <FeedbackButton />
              <LocaleSwitcher />
            </>
          }
        />
        <HomeStepper />
      </div>
      <GuideLinks />
      <LegalLinks />
    </div>
  )
}
