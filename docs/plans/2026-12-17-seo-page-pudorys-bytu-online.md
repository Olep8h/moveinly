# The first Czech page: `/cs/pudorys-bytu-online`

2026-12-17. The text is accepted. The owner's "yes", 2026-12-17: out together with the phone polish (its PDF is named on the page). **On production since 2026-12-17, 18:16**, made to be looked through since 21:45; the owner asked Search Console to index it the same day. The text lives in the code only: `src/features/floorPlanPage/` (the mockup is gone).

## Head

| | |
|---|---|
| Title (58 characters) | Půdorys bytu online zdarma: 2+kk, 3+1 i panelák · moveinly |
| Description (150) | Nakreslete si půdorys bytu online a zdarma: podle plochy ze smlouvy, podle plánu od developera, nebo od nuly. S ukázkami 2+kk a 3+1 a postupem měření. |
| H1 | Půdorys bytu online: nakreslete si svůj byt v měřítku |
| Address | `/cs/pudorys-bytu-online`, canonical to itself; hreflang `cs` alone until there is an English version |

## The queries (volumes from the owner: Sklik, Hledanost)

| Query | Volume | Where the page answers |
|---|---|---|
| půdorys bytu | 24 | H1, the two example plans |
| půdorys bytu online | 13 | title, H1, the first step one can try |
| půdorys bytu 2+kk / 3+1 / panelák and the like | 4 to 7 each | two sections with a drawing and a table of sizes; the panel building's widths |
| program na rozmístění nábytku | 3 | "Co s hotovým půdorysem" |

Seen in the results on 2026-12-17: tools (Cedreo, Sweet Home 3D, Planner 5D, GenRoom). For "2+kk / 3+1 / panelák" no page with sizes came up: theses, articles on what the
labels mean. That is the gap the two examples are for.

The home page's title also has "půdorys" ("Plánovač bytu: půdorys, nábytek a rozpočet"). It keeps "plánovač bytu"; this page takes "půdorys bytu". Look at both in Search Console after a month.

## Structure

Made to be looked through (the owner, 2026-12-17): no text was dropped for search engines, it is folded in the browser's own `<details>` (`Disclosure`), in the HTML from the start.

1. The heading, one sentence, and **the trial, no account:** the area and the layout give the flat's box and its rooms. By the template step's own code (`templateForm.ts`, `roomsOfLayout`,
   `FlatPreview`). The button leads to the sign-up and takes both along (below). Folded: what one does with the box.
2. Three ways to start, a card each: an icon, one line, "Jak na to" folded.
3. What 2+kk and 3+1 mean; the table of the rooms to draw is folded.
4. A 2+kk of 50 m²: the drawing. Folded under "Zobrazit rozměry": the table, and why the rooms add up to less than the contract says.
5. A 3+1 in a panel building: the drawing, the sizes folded the same way, "Na co si dát v paneláku pozor" folded.
6. How to draw a plan: six numbered steps, each with its how folded.
7. What to do with it: furniture, warnings, 3D, the catalogue, the PDF.
8. One invitation to sign up, then six questions, folded.

On a phone "Nakreslit svůj byt" stays at the bottom of the screen and leads back to the trial (`DrawMineBar`); it is away while the trial is in view, and while the invitation to sign up is (the owner, 2026-12-17: two buttons in a row). To the trial, not to the sign-up:
the area there is an example (54 m²) until the person types their own.

## What the page must not promise

- **No ready 2+kk or 3+1 to open.** The template gives one room of the flat's area and offers the rooms' names by the layout; the person draws the walls. The page says so in plain words.
- **Reading a plan from a picture is a beta on request.** It carries that mark. Tracing over a picture is open to everyone with an account.
- **The plan as a PDF** comes with the phone polish. The page names it, so it never goes out before that release.
- An account is needed to save; walls are drawn on a computer or a tablet.

## Where the numbers come from

- The labels: [ESTAV.cz](https://www.estav.cz/cz/4470.oznaceni-velikosti-bytu-jak-spravne-oznacit-dispozici-cislem-a-jak-spocitat-podlahovou-plochu) (an article of 2017).
- What counts into a flat's area: [government regulation 366/2013](https://www.zakonyprolidi.cz/cs/2013-366), § 3 (inner walls count) and § 5 (balconies, loggias and terraces are common parts).
- Panel buildings: panelaky.info, [T06B](https://panelaky.info/t06b/) and [the history of the systems](https://panelaky.info/vyvoj_panelaku/): load-bearing walls every 3.6 m, 14 cm in several regional variants
  (15 to 20 in others), partitions 6 or 8 cm; T08B has 6 m and 19 cm. 360 - 14 = 346 cm. Checked against the pages' own text.
- The two flats are ours, drawn for the page, and say so (`examples.ts`, millimetres: the drawings and the tables come from the same numbers; tests hold the sums, that no room overlaps
  another and that every door stands in a wall). The 3+1 has a hall and a corridor of 130 cm and a WC of its own beside the bathroom, as such flats do (the owner, 2026-12-17).
- The area a contract states is shown to one decimal place, as 366/2013, § 3 (4) rounds it: 50,0 and 73,4 m².
- Nothing comes from the shops' feeds.

All read 2026-12-17.

## Markup

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": "https://moveinly.app/cs/pudorys-bytu-online#webpage",
      "url": "https://moveinly.app/cs/pudorys-bytu-online",
      "name": "Půdorys bytu online: nakreslete si svůj byt v měřítku",
      "description": "Nakreslete si půdorys bytu online a zdarma: podle plochy ze smlouvy, podle plánu od developera, nebo od nuly. S ukázkami 2+kk a 3+1 a postupem měření.",
      "inLanguage": "cs",
      "isPartOf": { "@id": "https://moveinly.app/#website" },
      "publisher": { "@id": "https://moveinly.app/#organization" }
    },
    {
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "moveinly", "item": "https://moveinly.app/cs" },
        { "@type": "ListItem", "position": 2, "name": "Půdorys bytu online" }
      ]
    }
  ]
}
```

The questions stay on the page without `FAQPage`, for the reason in `2026-12-17-seo-page-vejde-se-nabytek.md`.

## The size goes along through the sign-up

The owner, 2026-12-17: nobody types the area and the layout twice, and nothing is kept on the device. The button leads to
`/account?mode=sign-up&next=/projects/new?start=size&area=68.5&layout=3-1` (`templatePath` in `src/features/projectStart/templateSearch.ts`; a layout is written with "-", since "+" means a space
in an address). The account page already carries `next` through the code from the e-mail and through Google; someone signed in goes straight on. `/projects/new` reads the two back
(`pictureSearchOf`) and drops what is no area (15 to 300 m²) or no layout. E2E: `e2e/floor-plan-page.spec.ts`.

## How it is served

The route is `/floor-plan-online`, its address `/cs/pudorys-bytu-online` (`src/lib/prerendered.ts`, `run_worker_first`): a file made by the build, in the sitemap, with hreflang `cs` alone;
`/floor-plan-online` is a 404 and the language switch leads to the English home page. The Czech home page links to it (`GuideLinks`).
