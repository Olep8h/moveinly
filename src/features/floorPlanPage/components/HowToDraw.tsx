import { Disclosure } from '#/components/disclosure/Disclosure'
import { PageSection } from './PageSection'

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
      <ol className="divide-y border-y">
        {STEPS.map(([step, how], index) => (
          <li key={step} className="flex gap-3">
            <span
              aria-hidden="true"
              className="bg-secondary text-secondary-foreground mt-2.5 grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums"
            >
              {index + 1}
            </span>
            <Disclosure label={step} className="min-w-0 flex-1">
              <p>{how}</p>
            </Disclosure>
          </li>
        ))}
      </ol>
    </PageSection>
  )
}
