import { PageSection } from '#/features/guides/components/PageSection'
import { StepList } from '#/features/guides/components/StepList'

const STEPS = [
  [
    'Změřte každou místnost od stěny ke stěně',
    'Uvnitř a na všech stranách. Protější stěny nemusí být stejně dlouhé.',
  ],
  [
    'Začněte největší místností',
    'Další přidávejte k ní. Délku stěny napište číslem, myší to na centimetr netrefíte.',
  ],
  [
    'Změřte tloušťku stěn ve dveřích',
    'Bez ní plán na konci nesedí o desítky centimetrů.',
  ],
  [
    'Doplňte dveře a okna',
    'Šířku, vzdálenost od rohu, stranu otevírání a výšku parapetu.',
  ],
  [
    'Zakreslete, co se nepohne',
    'Sloupy, výklenky, šachtu. Radiátory přidejte jako nábytek.',
  ],
  [
    'Zkontrolujte plochu',
    'Sečtěte místnosti, přidejte stěny uvnitř bytu a porovnejte to se smlouvou.',
  ],
] as const

/** "Jak nakreslit půdorys bytu krok za krokem": the steps to read at a glance, each with its how. */
export function HowToDraw() {
  return (
    <PageSection heading="Jak nakreslit půdorys bytu krok za krokem">
      <StepList steps={STEPS} />
    </PageSection>
  )
}
