import { PageSection } from '#/features/guides/components/PageSection'
import { SourceLink } from '#/features/guides/components/SourceLink'

const DISTANCES = [
  ['Hlavní průchod místností', '80–90 cm'],
  ['Mezi pohovkou a\u00a0konferenčním stolkem', '40–50 cm'],
  ['Vedle postele', '60–70 cm'],
  [
    'Kolem jídelního stolu, od hrany ke stěně',
    '60\u00a0cm, pohodlně 75\u00a0cm',
  ],
  ['Před skříní s\u00a0otevíravými dveřmi', '80–90 cm'],
  ['Mezi jídelním stolem a\u00a0kuchyňskou linkou', '120 cm'],
] as const

/** "Kolik místa nechat kolem nábytku": the page's answer, so its table stands open. */
export function Distances() {
  return (
    <PageSection heading="Kolik místa nechat kolem nábytku">
      <p>
        K&nbsp;šířce a&nbsp;hloubce z&nbsp;e-shopu přičtěte průchod: 80 až
        90&nbsp;cm tam, kudy se běžně chodí, 60&nbsp;cm vedle postele
        a&nbsp;75&nbsp;cm za jídelní židlí.
      </p>
      <table className="w-full border-collapse text-[15px] tabular-nums">
        <caption className="text-muted-foreground pb-2 text-left text-sm">
          Volné místo, se kterým počítat
        </caption>
        <thead>
          <tr className="text-muted-foreground border-b text-left text-sm">
            <th scope="col" className="py-2 pr-4 font-normal">
              Kde
            </th>
            <th scope="col" className="py-2 text-right font-normal">
              Kolik
            </th>
          </tr>
        </thead>
        <tbody>
          {DISTANCES.map(([where, much]) => (
            <tr key={where} className="border-b align-top">
              <th scope="row" className="py-2.5 pr-4 text-left font-normal">
                {where}
              </th>
              <td className="py-2.5 text-right font-medium">{much}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-muted-foreground text-sm">
        Jsou to doporučení z&nbsp;bytové praxe, ne norma. V&nbsp;malém bytě
        z&nbsp;nich někde uberete. Důležité je vědět kde a&nbsp;o&nbsp;kolik.
        Zdroje:{' '}
        <SourceLink href="https://www.on-interier.cz/jak-rozmistit-nabytek-rozmery/">
          ON-INTERIER
        </SourceLink>{' '}
        (průchody, pohovka, postel, skříň),{' '}
        <SourceLink href="https://www.novinky.cz/clanek/bydleni-jak-na-to-jak-chytre-zaridit-byt-podle-ergonomickych-pravidel-40241090">
          Novinky.cz
        </SourceLink>{' '}
        (jídelní stůl a&nbsp;linka).
      </p>
    </PageSection>
  )
}
