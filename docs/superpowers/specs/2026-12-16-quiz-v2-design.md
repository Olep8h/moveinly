# Quiz v2

Stage 4 of `docs/plans/2026-12-16-first-users-feedback.md`. Status: design, waits for the owner. Nothing is built.

## What is wrong today

1. **The photos differ in more than style.** Dark close-ups stand beside whole bright rooms; three of the four industrial photos are
   one loft; the rustic ones are American houses. Part of each choice is light and framing.
2. **Often there is no winner.** Each style is shown four times, so its score is one of five values. In a simulation (below) the
   first two styles come out exactly equal for 15 to 23 % of people, and the order of our own list decides.
3. **Palette and materials are guessed from the same photos, yet they matter most.** In the catalogue's "by taste" sort style weighs 0.15, palette
   and materials 0.425 each. Who picks a photo for its sofa also picks its brick wall.
4. Nothing can be refused: a round with four wrong photos still needs a pick.

## Mechanic

| Screens | What |
|---|---|
| 9 | Four photos, pick one or two, or "None of these" |
| 0 to 2 | Two photos side by side, only when the first two styles are close |
| 1 | Palette: five boards of colours, pick one or two |
| 1 | Materials: eight close-ups (without brick and plaster, which are walls, not furniture), pick up to three |
| 1 | The result, which can be corrected |

11 to 13 screens of choice, about 65 seconds at 5 seconds a screen: inside the 60 to 90 of the brief. A real run must confirm it.

**Close** means: the first two scores differ by no more than one pick (0.25, each style being shown four times). An A/B round counts as one more showing
for both and one more pick for the winner; if they still end equal, the winner of the A/B goes first. The second A/B is asked only when
they are still close, or when a third style equals the second.

**Does it help?** I simulated 40 000 made-up people with a true favourite and noisy choices. This shows how the rules behave, not
how real people do. (Likings drawn at random per style, noise per photo of half or the whole of their spread, a second photo when nearly as good.)

| | Favourite found, steady people | Favourite found, wavering people |
|---|---|---|
| Today: 8 styles, 8 rounds | 70 % | 56 % |
| 9 styles, 7 rounds, up to two A/B | 75 % | 58 % |
| **9 styles, 9 rounds, no A/B** | 66 % | 53 % |
| **9 styles, 9 rounds, up to two A/B** | **76 %** | **61 %** |
| 10 styles, 10 rounds, up to two A/B | 75 % | 60 % |

So the A/B rounds pay for the ninth style and more; a tenth style costs a round and gives nothing. Seven rounds are nearly as good as nine and shorter:
the fallback if people give up (`quiz_round_done` of stage 2 will show it).

**None of these** counts the four as shown and not picked. With fewer than three picks in all, the result says that we could not tell and offers the palette and
materials alone.

**Correcting the result.** "More" and "Less" beside each style, five levels, buttons and not a slider (easier on a phone and from the keyboard). The server keeps the answers
and the corrections and works the profile out from both, as it does today, so a changed formula can be applied again later.

**Palette and materials** are taken from what was picked directly; what the photos suggest counts at half for those not picked.

## Styles: nine, with "Modern"

Add **Modern** (cs "Moderní"): smooth fronts, straight lines, grey, white and one wood, built-in light. It is what most new Czech kitchens and
living walls look like (my judgement, not measured), and today such a person must choose between Minimal and Scandinavian. Nothing is removed. Not added: Provence (covered by
Rustic), Art deco, Glamour (few products in our feeds look like it).

**What it changes for products.** Every product picture has eight numbers, one per style. A ninth means scoring about 47 000 pictures again over several nights, and
the model's sense of "modern" is not measured.

- **A (recommended).** In the sort, Modern counts half as Minimal and half as Scandinavian. Nothing is scored again. With style at 0.15 the difference is small.
- B. A new version of the prompts and a new scoring. Later, when there is a labelled sample to check it on.

The lists of palettes and materials do not change, so no plan migration.

## Photos

54: 36 for the rounds (nine styles, four each) and 18 for A/B (two each). A person loads at most 40. Pexels and Unsplash, the brief's criteria, plus rules from the faults above: a
whole room or a clear half of it, daylight, eye level, no two from one flat, ordinary sizes. Living rooms 24, bedrooms 6, kitchens 6; a living wall or a kitchen per style where it can be found. Same files
as today (WebP, 640 and 1280), the set at 640 no heavier per person than now (691 KB). `SOURCES.md` gets the author too; today it has only the page. The contact sheet by round comes before
anything is wired in, with every photo's tags.

## Compatibility

- `QUIZ_VERSION` = 2. The answers become one of two shapes by `quizVersion`; version 1's photos list stays in the code while profiles of it exist. The tables do not change (`jsonb`).
- A profile of version 1 stays valid and is not recalculated. It has no "Modern": a missing style counts as the profile's mean, so the sort of such a person does not move. This needs a test first:
  today a missing style would break the sum.
- Nobody is made to repeat it. One line by the old result: "The quiz is new and more precise. Take it again?"
- Answers waiting in the tab of a guest (`moveinly:pending-taste`) are kept only for the same version, as today.
- The server accepts version 1 for one release more, for open tabs.
- Tests: scoring, "close", A/B and ties, none picked, corrections, a version 1 profile in the sort (the same order before and after, in TypeScript and SQL).

## Slices

4.1 domain and server (M), 4.2 photos and the contact sheet (M), 4.3 screens (M). 4.2 can start as soon as the styles are agreed.

## Questions for the owner

1. Nine styles with Modern, none removed (recommended)?
2. Nine rounds (recommended) or seven?
3. Modern as half Minimal, half Scandinavian in the catalogue for now (recommended)?
