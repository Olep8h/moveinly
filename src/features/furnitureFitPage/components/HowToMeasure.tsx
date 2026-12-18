import { PageSection } from '#/features/guides/components/PageSection'
import { StepList } from '#/features/guides/components/StepList'

const STEPS = [
  [
    'Změřte místnost ve výšce nábytku, ne jen u podlahy',
    'Stěny nebývají rovné a lišta ubere 1 až 2 cm.',
  ],
  [
    'Zakreslete, co se hýbe',
    'Dveře a kam se otevírají, okenní křídla, dvířka skříní, rozkládací pohovku v rozloženém stavu.',
  ],
  ['Označte, co nejde zakrýt', 'Radiátor, zásuvky, vypínače, parapet.'],
  [
    'Vezměte rozměry z parametrů výrobku, ne z názvu',
    'U postele bývá 160 × 200 v názvu jen matrace, celá postel je větší. U rohové sedačky si ověřte i stranu, na kterou je roh.',
  ],
  [
    'Nechte si rezervu, aspoň 2 cm z každé strany',
    'Míry v e-shopu i vaše vlastní se mohou o pár milimetrů lišit.',
  ],
] as const

/** "Jak změřit místo, než objednáte": five steps. */
export function HowToMeasure() {
  return (
    <PageSection heading="Jak změřit místo, než objednáte">
      <StepList steps={STEPS} />
    </PageSection>
  )
}
