# H3, the "unslop" pass over the home page (2026-12-05)

Measured on the prerendered home page (`/`, 1280 px and 390 px wide), text outside the pictures:

| Size | Weight | What |
| --- | --- | --- |
| 48 px (36 px on a phone) | 700 | The headline |
| 16 px | 600 | The six steps' titles |
| 14 px | 400 / 500 | The step's line, "Step n of 6", the header's links, the buttons |
| 13 px | 600 | The steps' numbers in their circles |

- Four sizes, within the rule of 3-4. Nothing to merge: the 13 px numbers sit in 28 px circles and would crowd at 14 px.
- Small captions: one line per step, shown only for the active one; nothing that repeats the title. Nothing to remove.
- Hover: every link and button has one, except the active step (it is the one shown) and the logo (the brand allows no hover effect, `LogoLink`).
- Real product screenshots next to the drawings: not done. The pictures are drawings on purpose (prerendered, light, the same in both languages, no shop's images on the home page). Whether a screenshot should replace a drawing on some step is the owner's call; it would change the page's weight and the privacy text (a shop's picture is loaded only through our proxy).

Result: no change to the page from H3. H1 (the plan that draws itself) and H2 (the sofa on step 4) are where the home page changes in M2.
