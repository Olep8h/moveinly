import { QuestionList } from '#/features/guides/components/QuestionList'

const QUESTIONS = [
  [
    'Jaký je nejmenší průchod mezi nábytkem?',
    'Na běžné cestě místností počítejte s 80 cm. Mezi nízkým nábytkem, třeba pohovkou a stolkem, stačí 40 až 50 cm, protože tudy procházejí jen nohy.',
  ],
  [
    'Jak velká sedačka se hodí do malého obýváku?',
    'Začněte hloubkou, ne šířkou. Po rohové sedačce, která sahá 170 cm do místnosti, zbývá v obýváku širokém 3 metry 130 cm, tedy průchod a úzký televizní stolek.',
  ],
  [
    'Kolik místa nechat kolem postele?',
    '60 až 70 cm na každé straně, ze které se vstává. Pokud naproti stojí skříň s otevíravými dveřmi, nechte před ní 80 až 90 cm.',
  ],
  [
    'Jak velký stůl se vejde do jídelny?',
    'Od šířky i délky místnosti odečtěte 150 cm, tedy 75 cm na každou stranu. Co zbude, je největší pohodlný stůl. V místnosti 3 × 3,5 m je to stůl 150 × 200 cm.',
  ],
  [
    'Stačí mi půdorys od developera?',
    'Na první plán ano. Před objednáním ale místnost přeměřte. Hotový byt se od výkresu může o několik centimetrů lišit a u vestavěné skříně na tom záleží.',
  ],
] as const

/** "Časté otázky" of the guide to what fits. */
export function Questions() {
  return <QuestionList questions={QUESTIONS} />
}
