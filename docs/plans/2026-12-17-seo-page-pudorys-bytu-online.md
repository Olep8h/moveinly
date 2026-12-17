# The first Czech page: `/cs/pudorys-bytu-online` (a draft for the owner's review)

2026-12-17. **Not published, not a route, not in the sitemap; published only after the owner's "yes".** The text as it would look:
`docs/mockups/2026-12-17-pudorys-bytu-online/` (open in a browser; it fits a phone). The text lives there only.

## Head

| | |
|---|---|
| Title (58 characters) | Půdorys bytu online zdarma: 2+kk, 3+1 i panelák · moveinly |
| Description (150) | Nakreslete si půdorys bytu online a zdarma: podle plochy ze smlouvy, podle plánu od developera, nebo od nuly. S ukázkami 2+kk a 3+1 a postupem měření. |
| H1 | Půdorys bytu online: nakreslete si svůj byt v měřítku |
| Address | `/cs/pudorys-bytu-online`, canonical to itself; no hreflang until there is an English version |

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

1. What one gets, in the first paragraph.
2. **Try it, no account:** the area and the layout give the flat's box and its rooms. On the real page this is the template step's own code (`templateForm.ts`, `roomsOfLayout`,
   `FlatPreview`); the mockup has a small stand-in. The button leads to the sign-up.
3. Three ways to start: the area from the contract, the developer's plan, from nothing.
4. What 2+kk and 3+1 mean, as a table of the rooms to draw.
5. A 2+kk of 50 m²: a drawing, a table, and why the rooms add up to less than the contract says.
6. A 3+1 in a panel building: a drawing, a table, what to look out for.
7. How to draw a plan, six steps.
8. What to do with it: furniture, warnings, 3D, the catalogue.
9. One invitation to sign up, then six questions.

## What the page must not promise

- **No ready 2+kk or 3+1 to open.** The template gives one room of the flat's area and offers the rooms' names by the layout; the person draws the walls. The page says so in plain words.
- **Reading a plan from a picture is a beta on request.** It carries that mark. Tracing over a picture is open to everyone with an account.
- **The plan as a PDF** is not on production yet. The sentence goes in only after that release (a comment marks it in the mockup).
- An account is needed to save; walls are drawn on a computer or a tablet.

## Where the numbers come from

- The labels: [ESTAV.cz](https://www.estav.cz/cz/4470.oznaceni-velikosti-bytu-jak-spravne-oznacit-dispozici-cislem-a-jak-spocitat-podlahovou-plochu) (an article of 2017).
- What counts into a flat's area: [government regulation 366/2013](https://www.zakonyprolidi.cz/cs/2013-366), § 3 (inner walls count) and § 5 (balconies, loggias and terraces are common parts).
- Panel buildings: panelaky.info, [T06B](https://panelaky.info/t06b/) and [the history of the systems](https://panelaky.info/vyvoj_panelaku/): load-bearing walls every 3.6 m, 14 cm in several regional variants
  (15 to 20 in others), partitions 6 or 8 cm; T08B has 6 m and 19 cm. 360 - 14 = 346 cm. Checked against the pages' own text.
- The two flats are ours, drawn for the page, and say so. The rooms' areas are worked out from their sizes by the script that drew them; no room overlaps another.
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

## Questions to the owner

1. The text.
2. The first step without an account, on the page itself: yes (recommended; it is the reason to stay on the page), or only a link to the sign-up?

## After the "yes"

The steps are in `docs/plans/2026-12-15-seo-release.md`, "The first page after it". About half a day with the template's step and e2e.
