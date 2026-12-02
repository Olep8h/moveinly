# Style scores: local demonstration (B6, step 3)

Date: 2026-12-01. Asked by the owner: show how the "By taste" order of sofas changes for his own taste profile once the style part is in.
Code: branch `feat/style-scores`; script `scripts/catalogue/style/scores-demo.ts`.

## How it was run

- Nothing was written to the production database. The script read, in one read-only transaction, a random sample of 260 products (`kind` `sofa` or `sofa_bed`, market `cz`, available, not removed, with a picture; ordered by `md5(id || '20261201')`), and the owner's stored taste profile (found through his account; neither his e-mail nor his id is kept here).
- The sample was copied into an in-memory PGlite with migration 0006 applied; picture keys were worked out as the import will write them.
- `runStyleScores` ran with the real embedder: CLIP base fp32 (`Xenova/clip-vit-base-patch32` @ `6b7c523`, `@huggingface/transformers` 4.3.2), model version `clip-vit-base-patch32@6b7c523/fp32/transformers-4.3.2/prompts-1`. Pictures were fetched as the nightly job will fetch them: two at a time per host, 500 ms between requests to one host, into a temporary folder deleted afterwards.
- Result: 259 (picture, kind) pairs scored, 0 skipped, 0 failed (260 products share 259 pairs); about a minute for the pictures and the model once it was downloaded.
- The statistics were recomputed from these 259 sofas only, so `k` = 0.468 here. In production they come from the whole scored catalogue (all kinds), so the numbers will differ; the method is the same.
- "By taste" search on the sample: 180 results (one per group of variants), all of them with style scores after the run.
- Owner's profile: leans to japandi, minimal, mid-century; likes dark and warm palettes over light (light 0), wood and fabric over light wood and stone.

## Before: no statistics (step 1, the style part neutral)

Today's weights (palette and materials 0.5 each, style 0). Under the new weights with a neutral style part every score is 0.075 + 0.85 × this one, so the order is the same.

| # | Product | Price | Palette | Materials | Leading style | Style part | Score | Rank after |
|---|---|---|---|---|---|---|---|---|
| 1 | Pohovka FRAXINI 1, látka mix modrý | 9 690 Kč | dark | fabric | — (neutral) | 0.5 | 0.4559 | 27 |
| 2 | Tmavě modrá rozkládací pohovka 140 cm Roots – Karup Design | 11 223 Kč | dark | fabric | — (neutral) | 0.5 | 0.4559 | 22 |
| 3 | Tmavě modrá žinylková rozkládací/s úložným prostorem pohovka 155 cm Laine – ELTAP | 13 617 Kč | dark | fabric | — (neutral) | 0.5 | 0.4559 | 36 |
| 4 | Pohovka/trojsedák MERCHANT, tmavě šedá/černá | 13 890 Kč | dark | fabric, leather | — (neutral) | 0.5 | 0.4559 | 93 |
| 5 | Pohovka BUKIN, černá látka/černá ekokůže | 14 770 Kč | dark | fabric, leather | — (neutral) | 0.5 | 0.4559 | 7 |
| 6 | Rozkládací pohovka LIMOGES 05, světle šedá látka/černá ekokůže | 14 860 Kč | dark | fabric, leather | — (neutral) | 0.5 | 0.4559 | 2 |
| 7 | Tmavě modrá pohovka z textilie bouclé 208 cm Poppy – Micadoni | 15 809 Kč | dark | fabric | — (neutral) | 0.5 | 0.4559 | 6 |
| 8 | Modrá rozkládací pohovka 160 cm Come – Bobochic Paris | 16 552 Kč | dark | fabric | — (neutral) | 0.5 | 0.4559 | 10 |
| 9 | Tmavě šedá rozkládací pohovka 207 cm Simon – Miuform | 17 490 Kč | dark | fabric | — (neutral) | 0.5 | 0.4559 | 67 |
| 10 | Tmavě šedá rozkládací pohovka 168 cm Lucky Lucy – Miuform | 17 774 Kč | dark | fabric | — (neutral) | 0.5 | 0.4559 | 4 |

All ten have the same score: dark fabric (leather adds nothing for this profile), so the order among them is by price alone.

## After: the style part and the measured weights (0.15 / 0.425 / 0.425)

| # | Product | Price | Palette | Materials | Leading style | Style part | Score | Rank before |
|---|---|---|---|---|---|---|---|---|
| 1 | Rozkládací pohovka GRAHAMIA 15, černá látka | 29 950 Kč | dark | fabric | japandi | 0.907 | 0.5235 | 19 |
| 2 | Rozkládací pohovka LIMOGES 05, světle šedá látka/černá ekokůže | 14 860 Kč | dark | fabric, leather | japandi | 0.877 | 0.5190 | 6 |
| 3 | Oranžová pohovka 214 cm Stay – Karup | 40 349 Kč | warm | fabric | mid-century | 1.000 | 0.5182 | 52 |
| 4 | Tmavě šedá rozkládací pohovka 168 cm Lucky Lucy – Miuform | 17 774 Kč | dark | fabric | japandi | 0.794 | 0.5066 | 10 |
| 5 | Tmavě šedá manšestrová rozkládací/s úložným prostorem pohovka 266 cm Kini – Makamii | 32 849 Kč | dark | fabric | japandi | 0.786 | 0.5053 | 21 |
| 6 | Tmavě modrá pohovka z textilie bouclé 208 cm Poppy – Micadoni | 15 809 Kč | dark | fabric | minimal | 0.673 | 0.4884 | 7 |
| 7 | Pohovka BUKIN, černá látka/černá ekokůže | 14 770 Kč | dark | fabric, leather | industrial | 0.667 | 0.4875 | 5 |
| 8 | Tmavě modrá manšestrová pohovka na každodenní spaní/rozkládací 220 cm Hugo – Bobochic Paris | 43 799 Kč | dark | fabric | industrial | 0.664 | 0.4872 | 24 |
| 9 | Tmavě modrá rozkládací pohovka 196 cm Base – Karup Design | 32 195 Kč | dark | fabric | scandinavian | 0.659 | 0.4863 | 18 |
| 10 | Modrá rozkládací pohovka 160 cm Come – Bobochic Paris | 16 552 Kč | dark | fabric | scandinavian | 0.655 | 0.4857 | 8 |

"Leading style" is the largest component of the product's normalised style vector: for reading this table only (no label is shown to a person). The style part uses the whole vector against the profile's, so a product led by another style can still be lifted when its other components lean the profile's way.

## What it shows

- The style part breaks the ties that palette and materials leave: 5 of the ten first products stay in the top ten, re-ordered by how close their pictures are to Japandi, minimal and mid-century; the cheapest tied ones whose pictures lean elsewhere drop (FRAXINI 1 to 27, MERCHANT to 93).
- A product can rise over a better palette: the orange "Stay" sofa (warm palette, 52nd before) reaches 3rd with a style part at the top of the range (mid-century). The weight 0.15 lets this happen only when the style signal is strong: it moves a score by at most ±0.075, while palette and materials span 0.85.
- The style part spreads from 0.655 to 1.000 within the new top ten; products without scores (none here; most of the catalogue on the first nights) keep 0.5 and sit between those the profile likes and those it does not.
- Caveat: the statistics of this run come from 259 sofas; with the whole catalogue the per-style means, spreads and `k` will change, and so will the exact order.
