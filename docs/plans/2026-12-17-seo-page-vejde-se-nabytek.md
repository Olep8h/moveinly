# The first Czech page: `/cs/vejde-se-nabytek` (a draft for the owner's review)

2026-12-17. **Not published, not a route, not in the sitemap.** The text as it would look:
`docs/mockups/2026-12-17-vejde-se-nabytek/index.html` (open it in a browser; it fits a phone). The text lives there only.

## Head

| | |
|---|---|
| Title (55 characters) | Vejde se nábytek do bytu? Rozměry a průchody · moveinly |
| Description (148) | Jak změřit místo, kolik nechat na průchod a jak velký nábytek se opravdu prodává. S tabulkou, příklady a pohovkou, kterou si na plánu sami posunete. |
| H1 | Vejde se nábytek do bytu? Zjistěte to, než ho koupíte |
| Address | `/cs/vejde-se-nabytek`, canonical to itself; no hreflang until there is an English version |

## Structure

1. The answer in the first paragraph, with three numbers.
2. The sofa a person can move (step 4 of the home page, `FurniturePicture`), no account needed. The mockup shows a still.
3. A table: how much room to leave.
4. A table from our own catalogue: how large furniture on sale really is. Nobody else has this one.
5. Three rooms worked out: sofa and TV, bed, dining table.
6. How to measure, five steps.
7. The way through the door, with the plain sentence that moveinly does not check it.
8. One invitation to sign up, then five questions.

Queries it answers (from the audit; volumes unknown): vejde se sedačka do obýváku, kolik místa nechat kolem postele, minimální průchod mezi
nábytkem, kolik místa kolem jídelního stolu, rozměry rohové sedačky do malého obýváku, jak změřit sedačku.

## Where the numbers come from

- Distances: [ON-INTERIER](https://www.on-interier.cz/jak-rozmistit-nabytek-rozmery/) and
  [Novinky.cz](https://www.novinky.cz/clanek/bydleni-jak-na-to-jak-chytre-zaridit-byt-podle-ergonomickych-pravidel-40241090), both read 2026-12-17.
  Sources differ by 10 to 20 cm, so the page calls them recommendations. The norm ČSN 73 4301 was not read, so it is not named.
- Sizes: `catalogue_products` on the preview branch (its copy of 2026-12-02, read only), the three Czech shops, variants on sale: 1 339 sofas, 3 318
  corner sofas, 2 507 double beds, 496 tables, 1 558 wardrobes, 882 TV stands. Width is the 25th to 75th percentile, depth the median.
  **To be counted again on fresh data before publishing.**
- A bed against its mattress: 3 156 beds with a known mattress, the middle half is 6 to 28 cm wider.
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

## Questions for the owner

1. The text itself: tone, and whether "pohovka" in our words beside "sedačka" in people's is right.
2. May we publish sizes counted from the partner shops' feeds? The page names no shop. The same question is open for prices (topic 3).
3. The search volumes of the queries above (Sklik, Keyword Planner) before it is built.

## After the "yes"

The steps are in `docs/plans/2026-12-15-seo-release.md`, "The first page after it". About half a day with the playable sofa and e2e.
