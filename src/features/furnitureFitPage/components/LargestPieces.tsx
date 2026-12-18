import { Disclosure } from '#/components/disclosure/Disclosure'
import { PageSection } from '#/features/guides/components/PageSection'
import { ROOM_SIZES, largestIn } from '../fitNumbers'

const COLUMNS = ['Místnost', 'Šířka postele', 'Šířka stolu', 'Hloubka pohovky']

/** "Jak velký kus se k vám vejde": the distances taken from a room's size. */
export function LargestPieces() {
  return (
    <PageSection heading={'Jak velký kus se k\u00a0vám vejde'}>
      <p>
        Stejné vzdálenosti, jen obráceně: od rozměru místnosti jsme odečetli
        místo na průchod. Zbude největší kus, který se tam vejde pohodlně.
      </p>
      <Disclosure look="inline" label="Zobrazit tabulku podle místnosti">
        <table className="w-full border-collapse text-[15px] tabular-nums">
          <caption className="text-muted-foreground pb-2 text-left text-sm">
            Největší rozměr podle místnosti, měřeno od stěny ke stěně
          </caption>
          <thead>
            <tr className="text-muted-foreground border-b text-left align-bottom text-sm">
              {COLUMNS.map((column) => (
                <th
                  key={column}
                  scope="col"
                  className="py-2 pr-3 font-normal last:pr-0"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROOM_SIZES.map((room) => {
              const { bed, table, sofa, withCoffeeTable } = largestIn(room)
              return (
                <tr key={room} className="border-b align-top">
                  <th
                    scope="row"
                    className="py-2.5 pr-3 text-left font-medium whitespace-nowrap"
                  >
                    {room}&nbsp;cm
                  </th>
                  <td className="py-2.5 pr-3">
                    {bed === 'widest' ? (
                      <>200&nbsp;cm a&nbsp;víc</>
                    ) : (
                      <>{bed}&nbsp;cm</>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap">
                    {table}&nbsp;cm
                  </td>
                  <td className="py-2.5">
                    {sofa}&nbsp;cm
                    <span className="text-muted-foreground block text-sm">
                      {withCoffeeTable ? 'se stolkem' : 'bez stolku'}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p>
          Postel má 60&nbsp;cm z&nbsp;obou stran, stůl 75&nbsp;cm na židle
          z&nbsp;obou stran. Pohovka stojí naproti televiznímu stolku hlubokému
          40&nbsp;cm, mezi nimi je konferenční stolek 55&nbsp;cm, mezera
          45&nbsp;cm a&nbsp;průchod 80&nbsp;cm. Bez konferenčního stolku získáte
          100&nbsp;cm navíc.
        </p>
      </Disclosure>
    </PageSection>
  )
}
