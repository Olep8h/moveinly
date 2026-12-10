import { ADDRESS, CONTACT_EMAIL, ICO, OPERATOR } from '../placeholders'
import type { LegalDocument } from '../legalDocument'

// Czech version of `terms.en.ts`: the same sections in the same order (a test checks it).
export const termsCs: LegalDocument = {
  title: 'Podmínky užívání',
  updated: {
    label: 'Poslední změna:',
    date: '10. prosince 2026',
    iso: '2026-12-10',
  },
  intro: [
    'Tyto podmínky jsou dohodou mezi vámi a námi, když používáte moveinly. Přečtěte si je prosím dříve, než si vytvoříte účet. Pokud s nimi nesouhlasíte, moveinly nepoužívejte.',
  ],
  sections: [
    {
      id: 'operator',
      heading: 'Kdo moveinly provozuje',
      blocks: [
        `moveinly provozuje ${OPERATOR}, IČO ${ICO}, s místem podnikání ${ADDRESS} („my“). Napsat nám můžete na ${CONTACT_EMAIL}.`,
      ],
    },
    {
      id: 'service',
      heading: 'Co je moveinly',
      blocks: [
        'moveinly je webová aplikace na adrese moveinly.app pro plánování zařízení nového bytu: nakreslíte půdorys, rozmístíte nábytek ve skutečných rozměrech, přidáte skutečné zboží z obchodů, vedete si nákupní seznam a rozpočet a v našem katalogu najdete zboží, které se vejde na dané místo a odpovídá vašemu vkusu.',
        'moveinly je zdarma. Pokud někdy zavedeme placené funkce, dáme vám vědět předem a nic vám nebudeme účtovat bez vaší výslovné objednávky.',
        'moveinly stále vylepšujeme, takže se funkce mohou měnit, přibývat i mizet. Pokud by vám změna moveinly podstatně zhoršila, dáme vám vědět předem; smlouvu pak můžete ukončit smazáním účtu a předtím si stáhnout projekty.',
        'Dbáme na to, aby moveinly fungoval tak, jak tyto podmínky popisují. moveinly je digitální služba a jako spotřebitel máte práva, která vám zákon dává, když digitální služba neodpovídá smlouvě (§ 2389a a násl. občanského zákoníku). Nic v těchto podmínkách je neomezuje. Když něco nefunguje, dejte nám vědět a opravíme to.',
      ],
    },
    {
      id: 'account',
      heading: 'Váš účet',
      blocks: [
        [
          { text: 'Kvíz stylu', to: '/style' },
          ' můžete projít bez účtu. K ukládání projektů účet potřebujete: s e-mailovou adresou a heslem, nebo přes Google.',
        ],
        {
          list: [
            'Uveďte skutečnou e-mailovou adresu, která patří vám: posíláme na ni kódy k jejímu ověření a k obnovení hesla.',
            'Heslo si nechte pro sebe. Za to, co se s vaším účtem děje, odpovídáte vy, ledaže ho někdo použil bez vašeho zavinění.',
            'Účet je pro jednu osobu. Musí vám být alespoň 15 let.',
          ],
        },
        [
          'Účet můžete kdykoli smazat na ',
          { text: 'stránce účtu', to: '/account' },
          '. Jak mazání probíhá a proč počká, dokud má projekt změny, které váš účet ještě nemá, vysvětlují ',
          { text: 'zásady ochrany osobních údajů', to: '/privacy' },
          '.',
        ],
      ],
    },
    {
      id: 'content',
      heading: 'Vaše projekty a obrázky',
      blocks: [
        'Co do moveinly vložíte (plány, poznámky, zboží, obrázky plánů), zůstává vaše. Dovolujete nám to uchovávat, kopírovat mezi vašimi zařízeními a zpracovávat v rozsahu potřebném k tomu, aby vám moveinly fungoval; nic víc.',
        'Nahrávejte jen obrázky, které smíte použít, a nic protiprávního. Obsah, který porušuje zákon nebo tyto podmínky, můžeme odstranit.',
        'To, na čem vám záleží, si zálohujte: slouží k tomu „Stáhnout všechny moje projekty“ na stránce účtu a export jednotlivých projektů.',
      ],
    },
    {
      id: 'sizes',
      heading: 'Rozměry, kontrola místa a obrázky',
      blocks: [
        'moveinly ukazuje rozměry, vzdálenosti, upozornění (například že kus nábytku blokuje dveře) a to, zda se zboží vejde na místo. Počítá je z toho, co jste zadali, a z toho, co o svém zboží uvádějí obchody. Pomáhají vám plánovat; měření nenahrazují.',
        'Než nakoupíte, změřte své místnosti a ověřte si rozměry zboží u obchodu. 3D zobrazení a obrázky jsou ilustrace, ne přesné podoby skutečného zboží. Zda se zboží skutečně vejde, závisí na rozměrech, které jste zadali, a na těch, které uvádí obchod.',
      ],
    },
    {
      id: 'shops',
      heading: 'Zboží, obchody a partnerské odkazy',
      blocks: [
        'Nic neprodáváme. Když si zboží koupíte, kupujete ho od obchodu a za jeho podmínek; za zboží, jeho cenu, doručení, vrácení a záruku odpovídá obchod.',
        'Ceny, dostupnost, fotografie, popisy a rozměry v katalogu pocházejí z produktových feedů a stránek obchodů. Odtud pochází i původní cena, kterou uvádíme jako „cena obchodu před slevou“: cenu i původní cenu stanovuje obchod a odpovídá za ně. Žádné vlastní slevy nepočítáme. Údaje mohou být zastaralé nebo chybné: platí to, co obchod uvádí na svém webu, když objednáváte.',
        'Některé odkazy do obchodů jsou partnerské, označené „Partnerský odkaz“. Vedou přes affiliate síť eHUB do obchodu. Když přes takový odkaz nakoupíte, obchod nám zaplatí provizi. Nic vás to nestojí navíc: cena je stejná jako bez odkazu.',
        'Katalog obsahuje zboží obchodů, se kterými máme partnerský program.',
        'Jak je katalog seřazen: podle řazení, které zvolíte. Pokud máte profil vkusu, otevře se seřazený „Podle vkusu“: na prvních místech je zboží, jehož barvy a materiály odpovídají vašemu profilu, potom levnější. Bez profilu se stránka katalogu otevře od nejlevnějšího a panel u kusu nábytku na plánu od zboží, které místo vyplní nejtěsněji. Ostatní řazení jsou podle ceny nebo podle toho, jak těsně zboží vyplní místo. V panelu u kusu nábytku je zboží nejdřív rozdělené podle toho, jak se do místa vejde (vejde se, těsně, rozměr neuveden, nevejde se), a zvolené řazení platí uvnitř každé skupiny. Provize pořadí neovlivňují a žádný obchod neplatí za vyšší umístění.',
        'Zboží přidané odkazem: náš server jednou načte stránku obchodu, aby za vás doplnil název, cenu a rozměry. Zkontrolujte je: stránka se může načíst chybně.',
      ],
    },
    {
      id: 'use',
      heading: 'Férové používání',
      blocks: [
        'Prosíme, nesnažte se:',
        {
          list: [
            'dostat se do cizích účtů nebo údajů nebo do částí moveinly, které nejsou určené vám;',
            'automaticky stahovat katalog nebo jiná data nebo přes moveinly hromadně načítat jiné weby;',
            'obcházet limity, ochranu přihlašovacích formulářů nebo jiná bezpečnostní opatření;',
            'úmyslně narušovat nebo přetěžovat moveinly.',
          ],
        },
        'Pokud účet tyto podmínky poruší závažně nebo opakovaně i po upozornění, můžeme ho pozastavit nebo zrušit. Pokud tomu nebrání zákon nebo bezpečnost ostatních, řekneme vám proč a dáme vám možnost si nejdřív stáhnout projekty.',
      ],
    },
    {
      id: 'liability',
      heading: 'Odpovědnost',
      blocks: [
        'Za újmu, kterou způsobíme, odpovídáme podle zákona. Nic v těchto podmínkách nevylučuje ani neomezuje naši povinnost nahradit újmu na životě nebo zdraví ani újmu způsobenou úmyslně nebo z hrubé nedbalosti (§ 2898 občanského zákoníku) a nic neomezuje práva, která má spotřebitel ze zákona.',
        'Údaje o zboží pocházejí od obchodů: názvy, ceny, cena obchodu před slevou, dostupnost, rozměry, fotografie a popisy. Odpovídá za ně obchod. Zobrazujeme je v podobě, v jaké je obchod poskytne, a nemůžeme ověřit každé zboží, proto neodpovídáme za újmu způsobenou chybou v údajích obchodu, ledaže jsme chybu způsobili sami.',
      ],
    },
    {
      id: 'changes',
      heading: 'Změny těchto podmínek',
      blocks: [
        'Podmínky můžeme změnit, když se změní moveinly nebo zákon. Datum nahoře říká, kdy se naposledy změnily. O důležité změně vám dáme vědět v aplikaci nebo e-mailem nejméně 14 dní předem. Pokud nesouhlasíte, můžete do té doby účet smazat; používáním moveinly po změně ji přijímáte.',
      ],
    },
    {
      id: 'law',
      heading: 'Rozhodné právo a spory',
      blocks: [
        'Tyto podmínky se řídí českým právem. Pokud jste spotřebitel s bydlištěm v jiné zemi EU, zůstává vám ochrana, kterou vám dávají kogentní předpisy vaší země.',
        `Když se něco nepovede, napište nám nejdřív na ${CONTACT_EMAIL}: chceme to vyřešit. Jako spotřebitel se můžete obrátit také na Českou obchodní inspekci (www.coi.cz), která řeší spotřebitelské spory mimosoudně, nebo na soud.`,
      ],
    },
  ],
}
