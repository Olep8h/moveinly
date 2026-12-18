import {
  Box,
  LayoutPanelLeft,
  Palette,
  Ruler,
  ShoppingBag,
  Wallet,
} from 'lucide-react'
import { GuideCard } from '#/features/guides/components/GuideCard'
import { PageSection } from '#/features/guides/components/PageSection'
import { BetaMark } from './BetaMark'
import { GuideLink } from './GuideLink'

/** "Co v moveinly navrhnete": six cards, each one line, the rest folded. */
export function WhatYouDesign() {
  return (
    <PageSection heading="Co v moveinly navrhnete">
      <ul className="grid gap-3 sm:grid-cols-2">
        <GuideCard
          foldLabel="Jak to funguje"
          icon={LayoutPanelLeft}
          title="Půdorys"
          line="Od nuly, podle plochy, nebo podle plánu od developera."
        >
          Místnosti, dveře a&nbsp;okna kreslíte v&nbsp;centimetrech. Plán od
          developera nahrajete jako obrázek a&nbsp;obkreslíte. Umíme ho
          i&nbsp;přečíst a&nbsp;místnosti nakreslit za vás. <BetaMark />{' '}
          Podrobně v&nbsp;průvodci{' '}
          <GuideLink to="/floor-plan-online">Půdorys bytu online</GuideLink>.
        </GuideCard>
        <GuideCard
          foldLabel="Jak to funguje"
          icon={Ruler}
          title="Nábytek ve skutečné velikosti"
          line="Hned vidíte, co se nevejde."
        >
          Pohovku, postel nebo kuchyňskou linku přetáhnete na plán a&nbsp;zadáte
          jejich rozměry. Když kus zasahuje do jiného, do stěny nebo blokuje
          dveře, plán ho označí. Kolik místa nechat kolem, najdete
          v&nbsp;průvodci{' '}
          <GuideLink to="/will-it-fit">Vejde se nábytek</GuideLink>.
        </GuideCard>
        <GuideCard
          foldLabel="Jak to funguje"
          icon={ShoppingBag}
          title="Skutečné zboží"
          line="Odkaz z e-shopu, nebo výběr z katalogu."
        >
          Vložíte odkaz na produkt a&nbsp;moveinly načte název, cenu
          a&nbsp;rozměry, pokud je obchod uvádí. Katalog nábytku z&nbsp;českých
          a&nbsp;slovenských e-shopů ukáže nejdřív kusy, které se na vybrané
          místo vejdou.
        </GuideCard>
        <GuideCard
          foldLabel="Jak to funguje"
          icon={Palette}
          title="Váš styl"
          line="Devět kol fotek, bez účtu."
        >
          V&nbsp;každém kole vyberete jeden nebo dva pokoje, které se vám líbí.
          Z&nbsp;odpovědí vznikne váš styl, barvy a&nbsp;materiály
          a&nbsp;katalog podle nich řadí zboží.
        </GuideCard>
        <GuideCard
          foldLabel="Jak to funguje"
          icon={Wallet}
          title="Rozpočet"
          line="Kolik stojí každý pokoj."
        >
          Ceny vybraných kusů se sčítají po pokojích i&nbsp;za celý byt
          a&nbsp;koupené si odškrtáte v&nbsp;nákupním seznamu. Pokoji můžete dát
          rozpočet a&nbsp;nechat si navrhnout sestavu, která se do něj vejde.
        </GuideCard>
        <GuideCard
          foldLabel="Jak to funguje"
          icon={Box}
          title="3D a procházka"
          line="Byt shora i očima."
        >
          Plán se jedním kliknutím promění v&nbsp;model, který otočíte
          a&nbsp;přiblížíte. V&nbsp;procházce jdete bytem ve výšce očí
          a&nbsp;uvidíte, kudy se projde.
        </GuideCard>
      </ul>
    </PageSection>
  )
}
