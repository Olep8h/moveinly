import { LegalLinks } from '#/components/layout/LegalLinks'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { ProjectsLink } from '#/components/layout/ProjectsLink'
import { SiteHeader } from '#/components/layout/SiteHeader'
import { PAGE_HEADING } from '../pageHead'
import { HowToDraw } from './HowToDraw'
import { LayoutNames } from './LayoutNames'
import { PageSection } from './PageSection'
import { PanelExample } from './PanelExample'
import { Questions } from './Questions'
import { TrySize } from './TrySize'
import { TwoRoomExample } from './TwoRoomExample'
import { WaysToStart } from './WaysToStart'
import { WhatNext } from './WhatNext'

/**
 * `/cs/pudorys-bytu-online` (owner, 2026-12-17; brief
 * `docs/plans/2026-12-17-seo-page-pudorys-bytu-online.md`). Czech only, so its text stands in its
 * components, not in the messages. Prerendered: nothing here may depend on the session or the
 * browser.
 */
export function FloorPlanPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <SiteHeader nav={<ProjectsLink />} tools={<LocaleSwitcher />} />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-12 pt-8 pb-16 leading-relaxed text-pretty">
        <div className="flex flex-col gap-4">
          <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            {PAGE_HEADING}
          </h1>
          <p className="text-lg">
            Půdorys nakreslíte přímo v&nbsp;prohlížeči, v&nbsp;centimetrech
            a&nbsp;zdarma. Začít můžete plochou ze smlouvy, plánem od
            developera, nebo prázdným listem. Do hotového plánu pak postavíte
            nábytek ve skutečné velikosti.
          </p>
          <p>
            Níže si vyzkoušíte první krok a&nbsp;najdete ukázkové půdorysy 2+kk
            a&nbsp;3+1 s&nbsp;rozměry.
          </p>
        </div>
        <PageSection heading="Začněte plochou bytu">
          <p>
            Zadejte plochu a&nbsp;dispozici. Uvidíte obrys bytu
            a&nbsp;místnosti, na které ho rozdělíte.
          </p>
          <TrySize />
          <p>
            Obrys je začátek, ne hotový byt. Poměr stran upravíte podle
            skutečnosti a&nbsp;místnosti oddělíte stěnami: nakreslíte čáru od
            jedné strany ke druhé a&nbsp;z&nbsp;jedné místnosti jsou dvě.
          </p>
        </PageSection>
        <WaysToStart />
        <LayoutNames />
        <TwoRoomExample />
        <PanelExample />
        <HowToDraw />
        <WhatNext />
        <Questions />
      </main>
      <LegalLinks />
    </div>
  )
}
