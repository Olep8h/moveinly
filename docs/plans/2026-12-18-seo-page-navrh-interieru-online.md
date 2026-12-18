# The second Czech page: `/cs/navrh-interieru-online` (a draft for the owner)

2026-12-18. **On production since 2026-12-18, 17:17** (version `463c2c7a-8656-4f47-80e8-0f81a358dca2`). The owner read the preview at 390 px and said yes after three changes: centimetres in the "Půdorys" card; furniture can be moved on a phone and the catalogue needs an account, so those two answers stay. Second in the owner's order (2026-12-17): the tool itself, free, online, the plan read from a picture.
The form is that of `/cs/pudorys-bytu-online` and `/cs/vejde-se-nabytek` (the owner, 2026-12-18): on top the point and a trial, the rest folded, the questions as an accordion.
What both pages share is in `src/features/guides/`; this one would get `src/features/interiorDesignPage/` and the route `/interior-design-online`.

**Decided (owner, 2026-12-18):** trial A, the quiz's first round on the page; "Pokračovat" goes to `/cs/style?first=<id>,<id>` with the picks, no account. In place of B, further down, a still of our 3D view (WebP, lazy) captioned "Celý byt si pak projdete ve 3D". The quiz has nine rounds of photos, not eight: the card and the trial say so.

## Head

| | |
|---|---|
| Title (59 characters) | Návrh interiéru online zdarma: byt, nábytek i 3D · moveinly |
| Description (150) | Navrhněte si interiér bytu online a zdarma: půdorys, nábytek ve skutečných rozměrech, zboží z obchodů, rozpočet a 3D. Plán z obrázku přečte AI (beta). |
| H1 | Návrh interiéru online: zařiďte byt dřív, než nakoupíte |
| Address | `/cs/navrh-interieru-online`, canonical to itself; hreflang `cs` alone until there is an English version |

## The queries (volumes from the owner: Sklik, Hledanost)

| Query | Volume | Where the page answers |
|---|---|---|
| návrhy interiérů | 41 | H1, "Co v moveinly navrhnete", "Designér, nebo online nástroj?" |
| návrh interiéru | 11 | H1, the six steps |
| návrh interiéru online zdarma | 6 | title, the first sentence, the first question |
| návrh interiéru v AI | 6 | "Návrh interiéru s AI: co umí a co ne", a question |
| plánovač bytu | 3 | stays with the home page's title; this page links to it |

Many who search "návrhy interiérů" look for a designer or for pictures. The page says plainly that it is a tool for doing it oneself, and when a designer is worth it.

## The text

Every fold is the browser's own `<details>` (`Disclosure`), its text in the HTML from the start.

### 1. On top

**H1:** Návrh interiéru online: zařiďte byt dřív, než nakoupíte

Nakreslete byt, rozmístěte nábytek ve skutečné velikosti, vyberte zboží, které se vejde, a&nbsp;celé to projděte ve 3D. Online a&nbsp;zdarma.

**The trial** (the owner's choice), then the button "Začít návrh" (to the sign-up and on to a new project).

### 2. Co v moveinly navrhnete

Six cards, each an icon, a title, one line and a fold "Jak to funguje".

| Card | Line | Folded |
|---|---|---|
| Půdorys | Od nuly, podle plochy, nebo podle plánu od developera. | Místnosti, dveře a okna kreslíte v centimetrech. Plán od developera nahrajete jako obrázek a obkreslíte. Umíme ho i přečíst a místnosti nakreslit za vás (*beta, na žádost*). Podrobně v průvodci [Půdorys bytu online](/cs/pudorys-bytu-online). |
| Nábytek ve skutečné velikosti | Hned vidíte, co se nevejde. | Pohovku, postel nebo kuchyňskou linku přetáhnete na plán a zadáte jejich rozměry. Když kus zasahuje do jiného, do stěny nebo blokuje dveře, plán ho označí. Kolik místa nechat kolem, najdete v průvodci [Vejde se nábytek](/cs/vejde-se-nabytek). |
| Skutečné zboží | Odkaz z e-shopu, nebo výběr z katalogu. | Vložíte odkaz na produkt a moveinly načte název, cenu a rozměry, pokud je obchod uvádí. Katalog nábytku z českých a slovenských e-shopů ukáže jen kusy, které se na vybrané místo vejdou. |
| Váš styl | Devět kol fotek, bez účtu. | V každém kole vyberete jeden nebo dva pokoje, které se vám líbí. Z odpovědí vznikne váš styl, barvy a materiály a katalog podle nich řadí zboží. |
| Rozpočet | Kolik stojí každý pokoj. | Ceny vybraných kusů se sčítají po pokojích i za celý byt a koupené si odškrtáte v nákupním seznamu. Pokoji můžete dát rozpočet a nechat si navrhnout sestavu, která se do něj vejde. |
| 3D a procházka | Byt shora i očima. | Plán se jedním kliknutím promění v model, který otočíte a přiblížíte. V procházce jdete bytem ve výšce očí a uvidíte, kudy se projde. |

### 3. Návrh interiéru s AI: co umí a co ne

Umělá inteligence v moveinly čte plány: z obrázku nebo PDF od developera nakreslí místnosti, dveře a okna. Je to beta na žádost a každý účet má omezený počet pokusů. Obrázky hotového interiéru (vizualizace) zatím nevytváříme.

Folded, "Proč začínáme plánem, ne obrázkem": Vygenerovaný obrázek pokoje vypadá přesvědčivě, ale rozměry nehlídá: pohovka na něm bývá větší, než se do pokoje vejde, a průchod užší, než se dá projít. Proto v moveinly začíná všechno plánem v měřítku a zbožím se skutečnými rozměry.

### 4. Návrh interiéru krok za krokem

Six numbered steps, each a sentence and a fold "Jak na to".

1. **Ujasněte si styl.** Co se vám líbí, než začnete vybírat. *Folded:* Projděte kvíz stylu nebo si uložte fotky pokojů, které se vám líbí, a hledejte, co mají společné: barvy, materiály, kolik věcí je na očích.
2. **Nakreslete byt.** Plán v měřítku je základ všeho dalšího. *Folded:* Začít můžete plochou ze smlouvy nebo plánem od developera. Po předání bytu místnosti přeměřte: plocha ve smlouvě zahrnuje i příčky.
3. **Rozvrhněte zóny.** Kde se bude spát, jíst, pracovat a kudy se bude chodit. *Folded:* Začněte velkými kusy: postel, pohovka, jídelní stůl, skříně. Malé věci přijdou nakonec.
4. **Nechte místo na průchod.** Pokoj musí jít projít i s otevřenými dveřmi. *Folded:* Tam, kudy se běžně chodí, počítejte asi s 90 cm, vedle postele s 60 cm a za jídelní židlí se 75 cm. Celá tabulka je v průvodci [Vejde se nábytek](/cs/vejde-se-nabytek).
5. **Vyberte skutečné kusy.** Rozměry z obchodu místo odhadu. *Folded:* Porovnejte rozměry produktu s místem na plánu. Myslete i na rozloženou pohovku, otevřená dvířka skříně a cestu dveřmi do bytu.
6. **Zkontrolujte celek.** Ve 3D a v procházce bytem. *Folded:* Projděte byt ve 3D, srovnejte cenu s rozpočtem a půdorys si stáhněte v PDF v měřítku: hodí se do obchodu i pro řemeslníky.

### 5. Designér, nebo online nástroj?

One paragraph, all of it folded under the heading's own fold "Kdy se vyplatí designér":
Interiérový designér přinese zkušenost, vlastní dodavatele a dohled nad realizací. Vyplatí se u rekonstrukce, atypického bytu nebo když na zařizování nemáte čas. Online nástroj se hodí, když si chcete byt zařídit sami, porovnat varianty a hlídat rozpočet. Obojí jde dohromady: plán z moveinly můžete designérovi poslat v PDF.

### 6. The invitation, then the questions

The invitation as on the other two pages ("Založit účet zdarma"), then six questions, folded:

| Question | Answer |
|---|---|
| Je návrh interiéru v moveinly opravdu zdarma? | Ano. Nakreslit byt, rozmístit nábytek, vybrat zboží a uložit projekt můžete zdarma. Potřebujete jen účet, ke kterému stačí e-mail. |
| Potřebuju k tomu účet? | Kvíz stylu projdete bez účtu. Plán, nábytek a katalog potřebují účet, aby se projekt uložil a byl po ruce na každém zařízení. |
| Funguje to na telefonu? | Stěny se kreslí na počítači nebo tabletu. Na telefonu projdete kvíz, prohlédnete si plán a posunete nábytek. |
| Umí moveinly navrhnout interiér pomocí AI? | AI v moveinly čte plán bytu z obrázku (beta, na žádost). Rozmístění nábytku a výběr zboží je na vás, obrázky interiéru zatím nevytváříme. |
| Z jakých obchodů je katalog? | Z českých a slovenských e-shopů s nábytkem, se kterými spolupracujeme; odkazy do nich jsou partnerské. Produkt z jiného obchodu přidáte odkazem. |
| Můžu návrh vytisknout nebo poslat? | Ano. Půdorys stáhnete jako PDF v měřítku, s rozměry a listem pro každou místnost. Celý projekt můžete uložit i do souboru. |

On a phone "Začít návrh" stays at the bottom and leads to the sign-up and on to a new project; away beside the trial and beside the invitation, as on the other pages.

## What the page must not promise

- **No pictures of a finished interior.** The AI render is not built; the page says "zatím nevytváříme" and nothing more about later.
- **Reading a plan from a picture is a beta on request**, with a limited number of attempts per account. It carries that mark wherever it is named.
- **"Zdarma"** holds today. When the paid pass comes (`docs/superpowers/specs/2026-12-17-payments-design.md`), the title, the first sentence and the first question change with it, in the same release.
- **Shops are not named** (partner terms); that links are partner links is said.
- Walls are drawn on a computer or a tablet; the catalogue and saving need an account.

## Where the claims come from

The code only, nothing from the feeds: the quiz (`src/domain/taste/quiz.ts`, 8 rounds of 4 photos, 1 or 2 picked), the warnings (`collidingItemIds`, `doorBlockingItemIds`), the product lookup (`src/server/products`: sizes only when the page states them), the catalogue's fit (`fitForPlace`), the room budget (`proposeRoomSet`), the walk ("Too narrow to pass"), the PDF (`plan_pdf_note`), the access to the plan from a picture (`DEFAULT_ATTEMPTS` 5).
The distances in step 4 are the ones `/cs/vejde-se-nabytek` gives and cites.

## Markup

`WebPage` and `BreadcrumbList`, as on the other two (name: the H1, description: the description above). No `FAQPage` (Google shows no FAQ results since 7 May 2026) and no `SoftwareApplication` (the home page carries it).

## Links

The page links to both guides (cards 1 and 2, step 4); `GuideLinks` in the footer of `/cs` gets a third link, "Návrh interiéru online".

## After the "yes"

Built on this branch like the two before: tests first for anything pure, the page and its trial, e2e (`e2e/interior-design-page.spec.ts` and the phone one), a11y, the preview, the owner's look at 390 px, then the release.
