import { QuestionList } from '#/features/guides/components/QuestionList'

const QUESTIONS = [
  [
    'Je návrh interiéru v moveinly opravdu zdarma?',
    'Ano. Nakreslit byt, rozmístit nábytek, vybrat zboží a uložit projekt můžete zdarma. Potřebujete jen účet, ke kterému stačí e-mail.',
  ],
  [
    'Potřebuju k tomu účet?',
    'Kvíz stylu projdete bez účtu. Plán, nábytek a katalog potřebují účet, aby se projekt uložil a byl po ruce na každém zařízení.',
  ],
  [
    'Funguje to na telefonu?',
    'Stěny se kreslí na počítači nebo tabletu. Na telefonu projdete kvíz, prohlédnete si plán a posunete nábytek.',
  ],
  [
    'Umí moveinly navrhnout interiér pomocí AI?',
    'AI v moveinly čte plán bytu z obrázku (beta, na žádost). Rozmístění nábytku a výběr zboží je na vás, obrázky interiéru zatím nevytváříme.',
  ],
  [
    'Z jakých obchodů je katalog?',
    'Z českých a slovenských e-shopů s nábytkem, se kterými spolupracujeme; odkazy do nich jsou partnerské. Produkt z jiného obchodu přidáte odkazem.',
  ],
  [
    'Můžu návrh vytisknout nebo poslat?',
    'Ano. Půdorys stáhnete jako PDF v měřítku, s rozměry a listem pro každou místnost. Celý projekt můžete uložit i do souboru.',
  ],
] as const

/** "Časté otázky" of the interior design guide. */
export function Questions() {
  return <QuestionList questions={QUESTIONS} />
}
