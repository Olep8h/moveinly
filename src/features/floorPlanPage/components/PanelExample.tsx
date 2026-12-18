import { Disclosure } from '#/components/disclosure/Disclosure'
import { PANEL_FLAT, contractArea, czechNumber } from '../examples'
import { ExamplePlan } from './ExamplePlan'
import { PageSection } from '#/features/guides/components/PageSection'
import { RoomsTable } from './RoomsTable'
import { Sizes } from './Sizes'
import { SourceLink } from '#/features/guides/components/SourceLink'

/** "Ukázkový půdorys bytu 3+1 v paneláku", and what to look out for in such a house. */
export function PanelExample() {
  return (
    <PageSection heading={'Ukázkový půdorys bytu 3+1 v paneláku'}>
      <figure className="bg-card flex flex-col gap-3 rounded-xl border p-5">
        <ExamplePlan
          flat={PANEL_FLAT}
          description="Půdorys bytu 3+1 přes dva stejně široké moduly po 346 centimetrech: pokoj a obývací pokoj na jedné straně domu, kuchyně a ložnice na druhé, mezi nimi předsíň, úzká chodba, WC a koupelna."
        />
        <figcaption className="text-muted-foreground text-sm">
          Ukázka: šířky podle T06B, hloubka a&nbsp;příčky jsou naše. Nosné stěny
          14&nbsp;cm, příčky 8&nbsp;cm. Rozměry v&nbsp;centimetrech.
        </figcaption>
      </figure>
      <Sizes of="bytu 3+1">
        <p>
          Panelák má jednu výhodu: šířky pokojů se opakují. V&nbsp;rozšířené
          soustavě T06B stojí nosné stěny po 3,6&nbsp;m a&nbsp;v&nbsp;řadě
          krajských variant mají tloušťku 14&nbsp;cm. Mezi nimi tak zbývá{' '}
          <strong>346&nbsp;cm</strong>, o&nbsp;něco méně po omítnutí. Tenhle byt
          zabírá dva takové moduly, okna má na obě strany domu a&nbsp;vchod ze
          schodiště. Předsíň i&nbsp;chodba ke kuchyni jsou široké 130&nbsp;cm,
          samostatné WC je vedle koupelny.
        </p>
        <RoomsTable
          flat={PANEL_FLAT}
          caption={'Místnosti ukázkového bytu 3+1'}
        />
        <p>
          Se stěnami uvnitř bytu je to{' '}
          {czechNumber(contractArea(PANEL_FLAT), 1)}
          &nbsp;m².
        </p>
      </Sizes>
      <Disclosure label={'Na co si dát v paneláku pozor'} className="border-y">
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li>
            <strong>Tloušťka stěny napoví.</strong> Příčky v&nbsp;T06B mají 6
            nebo 8&nbsp;cm, nosné stěny 14&nbsp;cm a&nbsp;víc. Změříte ji ve
            dveřích.
          </li>
          <li>
            <strong>Ne každý panelák má 3,6&nbsp;m.</strong> T08B stojí na
            šestimetrových modulech s&nbsp;nosnými stěnami 19&nbsp;cm
            a&nbsp;pokoje v&nbsp;něm dělí nenosné příčky.
          </li>
          <li>
            <strong>Než začnete bourat, zavolejte statika.</strong> Tloušťka je
            vodítko, ne důkaz.
          </li>
        </ul>
        <p className="text-muted-foreground text-sm">
          Zdroj:{' '}
          <SourceLink href="https://panelaky.info/t06b/">
            panelaky.info, T06B
          </SourceLink>{' '}
          a&nbsp;
          <SourceLink href="https://panelaky.info/vyvoj_panelaku/">
            vývoj konstrukčních soustav
          </SourceLink>
          .
        </p>
      </Disclosure>
    </PageSection>
  )
}
