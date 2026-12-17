import { Disclosure } from '#/components/disclosure/Disclosure'
import { PageSection } from '#/features/guides/components/PageSection'
import { SourceLink } from '#/features/guides/components/SourceLink'

const LAYOUTS = [
  ['1+kk', 'Pokoj s kuchyňským koutem, koupelna, předsíň'],
  ['2+kk', 'Obývací pokoj s kuchyní, ložnice, koupelna, předsíň'],
  ['2+1', 'Obývací pokoj, ložnice, kuchyně, koupelna, předsíň'],
  ['3+kk', 'Obývací pokoj s kuchyní, dva pokoje, koupelna, předsíň'],
  ['3+1', 'Obývací pokoj, dva pokoje, kuchyně, koupelna, předsíň'],
] as const

/** "Co znamená 2+kk a 3+1". */
export function LayoutNames() {
  return (
    <PageSection heading={'Co znamená 2+kk a 3+1'}>
      <p>
        První číslo je počet obytných místností. „+1“ znamená samostatnou
        kuchyň, „+kk“ kuchyňský kout v&nbsp;jedné z&nbsp;nich. Koupelna
        a&nbsp;předsíň se do čísla nepočítají, na plánu ale být musí.
      </p>
      <Disclosure look="inline" label="Zobrazit místnosti podle dispozice">
        <table className="w-full border-collapse text-[15px]">
          <caption className="text-muted-foreground pb-2 text-left text-sm">
            Kolik místností budete kreslit
          </caption>
          <thead>
            <tr className="text-muted-foreground border-b text-left text-sm">
              <th scope="col" className="py-2 pr-4 font-normal">
                Dispozice
              </th>
              <th scope="col" className="py-2 font-normal">
                Místnosti na plánu
              </th>
            </tr>
          </thead>
          <tbody>
            {LAYOUTS.map(([layout, rooms]) => (
              <tr key={layout} className="border-b align-top">
                <th
                  scope="row"
                  className="py-2.5 pr-4 text-left font-normal whitespace-nowrap"
                >
                  {layout}
                </th>
                <td className="py-2.5">{rooms}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-muted-foreground text-sm">
          Zdroj:{' '}
          <SourceLink href="https://www.estav.cz/cz/4470.oznaceni-velikosti-bytu-jak-spravne-oznacit-dispozici-cislem-a-jak-spocitat-podlahovou-plochu">
            ESTAV.cz
          </SourceLink>
          . Komora, šatna nebo samostatné WC se v&nbsp;označení neobjeví.
        </p>
      </Disclosure>
    </PageSection>
  )
}
