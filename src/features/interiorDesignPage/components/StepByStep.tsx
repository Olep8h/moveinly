import { PageSection } from '#/features/guides/components/PageSection'
import { StepList } from '#/features/guides/components/StepList'

const STEPS = [
  [
    'Ujasněte si styl, než začnete vybírat',
    'Projděte kvíz stylu nebo si uložte fotky pokojů, které se vám líbí, a hledejte, co mají společné: barvy, materiály, kolik věcí je na očích.',
  ],
  [
    'Nakreslete byt: plán v měřítku je základ všeho dalšího',
    'Začít můžete plochou ze smlouvy nebo plánem od developera. Po předání bytu místnosti přeměřte: plocha ve smlouvě zahrnuje i příčky.',
  ],
  [
    'Rozvrhněte zóny: kde se bude spát, jíst, pracovat a kudy chodit',
    'Začněte velkými kusy: postel, pohovka, jídelní stůl, skříně. Malé věci přijdou nakonec.',
  ],
  [
    'Nechte místo na průchod, i s otevřenými dveřmi',
    'Tam, kudy se běžně chodí, počítejte asi s 90 cm, vedle postele s 60 cm a za jídelní židlí se 75 cm. Celá tabulka je v průvodci Vejde se nábytek.',
  ],
  [
    'Vyberte skutečné kusy: rozměry z obchodu místo odhadu',
    'Porovnejte rozměry produktu s místem na plánu. Myslete i na rozloženou pohovku, otevřená dvířka skříně a cestu dveřmi do bytu.',
  ],
  [
    'Zkontrolujte celek ve 3D a v procházce bytem',
    'Projděte byt ve 3D, srovnejte cenu s rozpočtem a půdorys si stáhněte v PDF v měřítku: hodí se do obchodu i pro řemeslníky.',
  ],
] as const

/** "Návrh interiéru krok za krokem": six steps, each with its how folded. */
export function StepByStep() {
  return (
    <PageSection heading="Návrh interiéru krok za krokem">
      <StepList steps={STEPS} />
    </PageSection>
  )
}
