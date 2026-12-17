import { LegalLinks } from '#/components/layout/LegalLinks'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { ProjectsLink } from '#/components/layout/ProjectsLink'
import { SiteHeader } from '#/components/layout/SiteHeader'
import type { ReactNode } from 'react'

/**
 * A guide's page: the site's header, one column of text, the legal links, and the phone's button
 * (`bar`, a `DrawMineBar`) last, so that it never lies over the page's end.
 */
export function GuideLayout(props: { bar: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <SiteHeader nav={<ProjectsLink />} tools={<LocaleSwitcher />} />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-12 pt-8 pb-16 leading-relaxed text-pretty">
        {props.children}
      </main>
      <LegalLinks />
      {props.bar}
    </div>
  )
}
