import { PageSection } from './PageSection'

/** "Jak nakreslit půdorys bytu krok za krokem". */
export function HowToDraw() {
  return (
    <PageSection heading="Jak nakreslit půdorys bytu krok za krokem">
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        <li>
          <strong>Změřte každou místnost od stěny ke stěně,</strong> uvnitř
          a&nbsp;na všech stranách. Protější stěny nemusí být stejně dlouhé.
        </li>
        <li>
          <strong>Začněte největší místností</strong> a&nbsp;další přidávejte
          k&nbsp;ní. Délku stěny napište číslem, myší to na centimetr netrefíte.
        </li>
        <li>
          <strong>Změřte tloušťku stěn ve dveřích.</strong> Bez ní plán na konci
          nesedí o&nbsp;desítky centimetrů.
        </li>
        <li>
          <strong>Doplňte dveře a&nbsp;okna:</strong> šířku, vzdálenost od rohu,
          stranu otevírání a&nbsp;výšku parapetu.
        </li>
        <li>
          <strong>Zakreslete, co se nepohne:</strong> sloupy, výklenky, šachtu.
          Radiátory přidejte jako nábytek.
        </li>
        <li>
          <strong>Zkontrolujte plochu.</strong> Sečtěte místnosti, přidejte
          stěny uvnitř bytu a&nbsp;porovnejte to se smlouvou.
        </li>
      </ol>
    </PageSection>
  )
}
