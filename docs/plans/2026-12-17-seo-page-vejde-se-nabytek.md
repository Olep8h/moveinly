# The third Czech page: `/cs/vejde-se-nabytek` (on production since 2026-12-18, 10:20)

**Third since 2026-12-17** (the owner, by the search volumes: "vejde se gauč / sedačka" 0 to 2). First `/cs/pudorys-bytu-online`, then `/cs/navrh-interieru-online`.
The version without feeds went out. **eHUB answered (2026-12-21): the feeds serve only the catalogue with partner links; aggregate numbers counted from them (sizes, prices) are not published.** So the table of real sizes never comes back; "Orientační rozměry" (general sizes, below) stands in its place.

2026-12-18: the owner looked at the preview at 390 px and said yes; the distances table stays open. Merged into `dev` and released the same morning (version `6028a7da-a50a-488d-9e0f-a8308a561230`).

2026-12-17. **Not published:** the route is on its own branch only. The first drawing of the text:
`docs/mockups/2026-12-17-vejde-se-nabytek/` (open in a browser; it fits a phone). The text now lives in the page's components.

## Head

| | |
|---|---|
| Title (55 characters) | Vejde se nábytek do bytu? Rozměry a průchody · moveinly |
| Description (148) | Jak změřit místo, kolik nechat na průchod a jak velký nábytek se opravdu prodává. S tabulkou, příklady a pohovkou, kterou si na plánu sami posunete. |
| H1 | Vejde se nábytek do bytu? Zjistěte to, než ho koupíte |
| Address | `/cs/vejde-se-nabytek`, canonical to itself; no hreflang until there is an English version |

## Structure

**Built on `feat/seo-vejde-se`, not merged, not published** (2026-12-17; `src/features/furnitureFitPage/`, the route `/will-it-fit`), from `without-feeds.html`. The form follows
`/cs/pudorys-bytu-online` (the owner, 2026-12-17); what both pages share is in `src/features/guides/`.

1. The heading, one sentence, and the sofa a person can move (step 4 of the home page, `SofaRoom`), without its demo and without an account.
2. How much room to leave: the table **open**, it is the page's answer; under it, in small print, that these are recommendations, and the sources.
3. How large a piece fits: one paragraph, the table by the room's size folded with its arithmetic. Worked out in `fitNumbers.ts`, tests hold the owner's checked table.
3b. "Orientační rozměry" (2026-12-21, open): general sizes of a 2-seat, 3-seat and corner sofa, beds by the standard mattresses, dining tables for 4 and 6, a wardrobe, a TV stand; under it «Orientační hodnoty, konkrétní rozměry najdete u produktu.» and a link to `/cs/catalog`. Data in `typicalSizes.ts`; a test holds the page's own examples inside its ranges.
4. Three examples, a card each: an icon, how large a room it needs, "Jak to vychází" folded.
5. How to measure: five numbered steps, each with its how folded.
6. The way through the door: two folds; that moveinly does not check it is never folded.
7. One invitation to sign up, then five questions, folded.

On a phone "Nakreslit svůj byt" stays at the bottom and leads to the sign-up and on to a new project (the sofa takes nothing to carry along); away beside the sofa and beside the invitation.
The navigation sentence "Níže najdete tabulku…" was dropped; a step's text after its fold got its own verb where it had lost it.

Queries it answers (from the audit; volumes unknown): vejde se sedačka do obýváku, kolik místa nechat kolem postele, minimální průchod mezi
nábytkem, kolik místa kolem jídelního stolu, rozměry rohové sedačky do malého obýváku, jak změřit sedačku.

## Where the numbers come from

- Distances: [ON-INTERIER](https://www.on-interier.cz/jak-rozmistit-nabytek-rozmery/) and
  [Novinky.cz](https://www.novinky.cz/clanek/bydleni-jak-na-to-jak-chytre-zaridit-byt-podle-ergonomickych-pravidel-40241090), both read 2026-12-17.
  Sources differ by 10 to 20 cm, so the page calls them recommendations. The norm ČSN 73 4301 was not read, so it is not named.
- "Orientační rozměry" (2026-12-21): general numbers, not counted from any feed: the standard mattress sizes (90, 140, 160, 180 × 200 cm),
  60 cm of a table's edge per person, wardrobe modules of 50 cm and a hanger's depth, and the usual ranges of sofas and TV stands. No shop, product or price is named.
- The sizes once counted from the catalogue's feeds for a table of real sizes are no longer kept here: eHUB's answer of 2026-12-21 says they are not published.
- Doors: sources disagree on how much an "80" door leaves free ([Hörmann](https://www.hormann.cz/tipy/detail/rozmery-zarubni-a-interierovych-dveri-tyto-miry-byste-meli-znat/),
  [ESTAV](https://www.estav.cz/cz/2844.doporucene-rozmery-dveri-a-smer-jejich-otevirani)), so the page says to measure.

## Markup

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": "https://moveinly.app/cs/vejde-se-nabytek#webpage",
      "url": "https://moveinly.app/cs/vejde-se-nabytek",
      "name": "Vejde se nábytek do bytu? Zjistěte to, než ho koupíte",
      "description": "Jak změřit místo, kolik nechat na průchod a jak velký nábytek se opravdu prodává. S tabulkou, příklady a pohovkou, kterou si na plánu sami posunete.",
      "inLanguage": "cs",
      "isPartOf": { "@id": "https://moveinly.app/#website" },
      "publisher": { "@id": "https://moveinly.app/#organization" }
    },
    {
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "moveinly", "item": "https://moveinly.app/cs" },
        { "@type": "ListItem", "position": 2, "name": "Vejde se nábytek do bytu?" }
      ]
    }
  ]
}
```

No `FAQPage`: the questions stay on the page for people, but Google has not shown FAQ results since 7 May 2026
([its documentation's notice](https://developers.google.com/search/docs/appearance/structured-data/faqpage), read 2026-12-17). No `Article` either: there is no author to name.

## Two versions (the owner, 2026-12-17)

- **`without-feeds.html` goes out first**, once the search volumes are here. Nothing in it is counted from the feeds.
- `index.html` had the table "Jak velký nábytek se opravdu prodává", counted from the feeds. It is removed (2026-12-21): eHUB answered that the feeds serve only the catalogue, so the table never comes back.

The feeds' numbers stood in more places than the table, so these changed too: the description (now 141 characters: "Jak změřit místo, kolik nechat na průchod a jak velký kus se k vám vejde. S tabulkami, příklady a pohovkou, kterou si na plánu sami posunete."; the markup takes the same),
the first paragraphs, how much wider a bed is than its mattress, the usual depth of sofas. The sizes in the examples are now plainly examples.
In the table's place stands another one: the largest bed, table and sofa for a room of 240 to 360 cm, the distances of the first table taken from the room's size. The owner checked it (2026-12-17): where no coffee table fits, the cell gives the sofa's depth without one
(240 cm: 120, 270 cm: 150), and a bed stops at "200 cm a víc", the widest usual one.

## The owner's answers (2026-12-17)

1. The text is right; the arithmetic is checked.
2. The terms of the networks first: the next section. Nothing from the feeds is published before eHUB answers.
3. The owner brings the search volumes.

## May we publish numbers counted from the feeds

Read 2026-12-17. Our reading, not legal advice.

| Network | What its terms say | So |
|---|---|---|
| Awin | [Standard Terms for Publishers 2026](https://www.awin.com/docs.awin.com/Legal/Publisher+Terms/2026/EN+(UK)_Awin+AG+Publisher+terms_2026.pdf), 10.1 and 10.8: its material is licensed for promoting the advertisers only | Statistics of our own need Awin's written consent. **The numbers on this page use no Awin feed**; keep it so |
| eHUB | [Terms](https://ehub.cz/obchodni-podminky) and [code](https://ehub.cz/kodex): nothing about statistics from feeds. "Rules of the game", items 7 and 11: confidentiality, a penalty of 100 000 Kč | Not allowed in so many words, not forbidden either. **Ask in writing before publishing** |

Not checked: the conditions of each shop's own programme inside eHUB. A shop may forbid more than the network does.

If eHUB says no, the page keeps its distances and examples and loses the table of real sizes (or takes sizes measured by us, with the source named).

**eHUB's answer (2026-12-21):** the feeds are for the catalogue with partner links only; summary numbers from them (sizes, prices) are not published in articles. The page took general sizes instead ("Orientační rozměry").

### The question to eHUB (a draft, for the owner to send)

> Předmět: Využití produktových feedů pro souhrnné statistiky
>
> Dobrý den,
>
> jsme váš partner, web moveinly.app. Produktové feedy používáme v katalogu nábytku, odkud vedou partnerské odkazy do obchodů.
>
> Rádi bychom na webu zveřejnili článek se souhrnnými čísly, například jak široké bývají prodávané pohovky. Čísla by byla spočítaná
> z rozměrů ve feedech více obchodů dohromady. Neuváděli bychom názvy obchodů, jednotlivé produkty, ceny ani údaje o provizích.
>
> 1. Dovolují podmínky eHUB takové využití feedů?
> 2. Potřebujeme k tomu souhlas jednotlivých obchodů (Bonami, Nejlevnější nábytek, Kondela)?
> 3. Platila by stejná odpověď i pro souhrnné ceny, například obvyklou cenu pohovky?
>
> Děkujeme

## After the "yes"

The steps are in `docs/plans/2026-12-15-seo-release.md`, "The first page after it". About half a day with the playable sofa and e2e.
