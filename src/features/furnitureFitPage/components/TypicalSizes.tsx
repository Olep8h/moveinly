import { Link } from '@tanstack/react-router'
import { PageSection } from '#/features/guides/components/PageSection'
import { TYPICAL_SIZES, rangeText } from '../typicalSizes'

/** "Orientační rozměry": general sizes of the usual pieces, and the way on to real products. */
export function TypicalSizes() {
  return (
    <PageSection heading="Orientační rozměry">
      <p>
        Než vyberete konkrétní kus, počítejte s&nbsp;běžným rozpětím. Matrace
        mají standardní rozměry, u&nbsp;stolu se počítá 60&nbsp;cm hrany na
        osobu a&nbsp;skříně se skládají z&nbsp;dílů po 50&nbsp;cm.
      </p>
      <table className="w-full border-collapse text-[15px] tabular-nums">
        <caption className="text-muted-foreground pb-2 text-left text-sm">
          Běžné rozměry nábytku. U&nbsp;postele je hloubkou její délka,
          u&nbsp;rohové sedačky kratší strana.
        </caption>
        <thead>
          <tr className="text-muted-foreground border-b text-left align-bottom text-sm">
            <th scope="col" className="py-2 pr-3 font-normal">
              Kus
            </th>
            <th scope="col" className="py-2 pr-3 font-normal">
              Šířka
            </th>
            <th scope="col" className="py-2 font-normal">
              Hloubka
            </th>
          </tr>
        </thead>
        <tbody>
          {TYPICAL_SIZES.map(({ piece, width, depth, widthNote }) => (
            <tr key={piece} className="border-b align-top">
              <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                {piece}
              </th>
              <td className="py-2.5 pr-3 font-medium whitespace-nowrap">
                {rangeText(width)}
                {widthNote && (
                  <span className="text-muted-foreground block text-sm font-normal">
                    {widthNote}
                  </span>
                )}
              </td>
              <td className="py-2.5 font-medium whitespace-nowrap">
                {rangeText(depth)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-muted-foreground text-sm">
        Orientační hodnoty, konkrétní rozměry najdete u&nbsp;produktu.{' '}
        <Link
          to="/catalog"
          className="text-primary focus-visible:ring-ring rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2"
        >
          Prohlédnout katalog nábytku
        </Link>
      </p>
    </PageSection>
  )
}
