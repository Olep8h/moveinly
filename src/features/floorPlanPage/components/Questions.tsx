import { PageSection } from './PageSection'

const QUESTIONS = [
  [
    'Je kreslení půdorysu opravdu zdarma?',
    'Ano. Nakreslit byt, rozmístit nábytek i uložit projekt můžete zdarma. Potřebujete jen účet, ke kterému stačí e-mail.',
  ],
  [
    'Musím něco instalovat?',
    'Ne. Vše běží v prohlížeči. Stěny se kreslí na počítači nebo tabletu, na telefonu si hotový plán prohlédnete.',
  ],
  [
    'Jak nakreslím půdorys podle PDF od developera?',
    'Nahrajte do projektu obrázek plánu, označte na něm jednu známou délku a místnosti přes něj obkreslete. Z PDF si k tomu uložte stránku s bytem jako obrázek. Kdo má přístup k automatickému čtení, nahraje přímo PDF.',
  ],
  [
    'Proč mi součet místností nesedí s plochou ve smlouvě?',
    'Do podlahové plochy bytu se podle nařízení vlády počítají i stěny a příčky uvnitř bytu. Plocha ve smlouvě proto bývá o něco větší než součet místností. Balkon, lodžie a terasa se do ní nepočítají.',
  ],
  [
    'Kde najdu půdorys svého bytu v paneláku?',
    'Zeptejte se družstva nebo společenství vlastníků, případně na stavebním úřadě, kde bývá uložená dokumentace domu. I tak byt přeměřte: po rekonstrukci se může lišit.',
  ],
  [
    'Můžu půdorys použít pro stavební úřad?',
    'Ne. Plán z moveinly slouží k zařizování bytu. Výkresy pro úřad nebo stavbu musí připravit projektant.',
  ],
] as const

/** "Časté otázky", open: the answers are there for people, not hidden behind a click. */
export function Questions() {
  return (
    <PageSection heading="Časté otázky">
      <div className="flex flex-col gap-5">
        {QUESTIONS.map(([question, answer]) => (
          <div key={question} className="flex flex-col gap-1">
            <h3 className="font-semibold">{question}</h3>
            <p>{answer}</p>
          </div>
        ))}
      </div>
    </PageSection>
  )
}
