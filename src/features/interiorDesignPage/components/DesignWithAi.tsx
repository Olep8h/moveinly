import { Disclosure } from '#/components/disclosure/Disclosure'
import { PageSection } from '#/features/guides/components/PageSection'
import { BetaMark } from './BetaMark'

/** "Návrh interiéru s AI: co umí a co ne": plainly what is built, and what is not. */
export function DesignWithAi() {
  return (
    <PageSection heading="Návrh interiéru s AI: co umí a co ne">
      <p>
        Umělá inteligence v&nbsp;moveinly čte plány: z&nbsp;obrázku nebo PDF od
        developera nakreslí místnosti, dveře a&nbsp;okna. <BetaMark /> Každý
        účet má omezený počet pokusů a&nbsp;návrh je potřeba zkontrolovat
        a&nbsp;doladit. Obrázky hotového interiéru (vizualizace) zatím
        nevytváříme.
      </p>
      <Disclosure label="Proč začínáme plánem, ne obrázkem">
        <p>
          Vygenerovaný obrázek pokoje vypadá přesvědčivě, ale rozměry nehlídá:
          pohovka na něm bývá větší, než se do pokoje vejde, a&nbsp;průchod
          užší, než se dá projít. Proto v&nbsp;moveinly začíná všechno plánem
          v&nbsp;měřítku a&nbsp;zbožím se skutečnými rozměry.
        </p>
      </Disclosure>
    </PageSection>
  )
}
