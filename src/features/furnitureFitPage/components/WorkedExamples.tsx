import { BedDouble, Sofa, Utensils } from 'lucide-react'
import { GuideCard } from '#/features/guides/components/GuideCard'
import { PageSection } from '#/features/guides/components/PageSection'
import { EXAMPLES } from '../fitNumbers'

const { sofa, bed, table } = EXAMPLES

/** "Tři příklady s čísly": how large a room each piece needs, and how it comes out folded. */
export function WorkedExamples() {
  return (
    <PageSection heading={'Tři příklady s\u00a0čísly'}>
      <ul className="grid gap-3 sm:grid-cols-3">
        <GuideCard
          icon={Sofa}
          title="Pohovka naproti televizi"
          line={<>{sofa.total}&nbsp;cm od stěny ke stěně</>}
          foldLabel="Jak to vychází"
        >
          Vezměme pohovku hlubokou {sofa.depth}&nbsp;cm. K&nbsp;ní mezera
          45&nbsp;cm, konferenční stolek 55&nbsp;cm, průchod 80&nbsp;cm
          a&nbsp;televizní stolek 40&nbsp;cm. Dohromady {sofa.total}&nbsp;cm.
          Bez konferenčního stolku stačí {sofa.withoutCoffeeTable}&nbsp;cm.
        </GuideCard>
        <GuideCard
          icon={BedDouble}
          title={'Postel pro dva v\u00a0ložnici'}
          line={<>{bed.total}&nbsp;cm na šířku místnosti</>}
          foldLabel="Jak to vychází"
        >
          Vezměme postel širokou {bed.width}&nbsp;cm. S&nbsp;60&nbsp;cm
          z&nbsp;každé strany potřebuje místnost na šířku {bed.total}&nbsp;cm.
          Je-li užší, dá se postel přisunout jednou stranou ke stěně. Jeden
          z&nbsp;vás pak bude přelézat.
        </GuideCard>
        <GuideCard
          icon={Utensils}
          title="Jídelní stůl"
          line={<>{table.total}&nbsp;cm i&nbsp;s&nbsp;židlemi</>}
          foldLabel="Jak to vychází"
        >
          Stůl hluboký {table.depth}&nbsp;cm a&nbsp;75&nbsp;cm na židli
          z&nbsp;obou stran: {table.total}&nbsp;cm. Se stolem přisunutým ke
          stěně vystačíte se {table.againstWall}&nbsp;cm, přijdete ale
          o&nbsp;místa na jedné straně.
        </GuideCard>
      </ul>
    </PageSection>
  )
}
