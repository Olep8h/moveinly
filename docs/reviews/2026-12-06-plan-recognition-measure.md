# Plan recognition S0: measurement (2026-12-06)

The plan (`docs/plans/2026-12-06-plan-from-photo.md`, slice S0) asks which model, input form and prompt read a flat's plan best,
before any product code. This report gives the numbers of three stages and a recommendation with options.
Spent: **14.41 USD of 15** (stage 1: 1.06, stage 2: 2.86, stage 3: 10.03, the small-sheet check: 0.46).

**Decision (owner, 2026-12-06): option 1, Opus 5.5 high, prompt A, tiles in one request; the quarters are enlarged to the model's limit with no cap.** The zoom tool and prompt B are not taken.

## How it was measured

- **Dataset**: 11 plans and 1 control picture, kept outside the repository. 5 developers' brochures (n1-n5: four PDFs with a text layer,
  one picture), 3 Czech plan pictures (c1 is 472 × 377 px, c2 577 × 346, c3 1809 × 2560), 3 hard cases (h1: several levels on one sheet
  with a podium step inside the main one; h2: a rotated PDF page without text; h3: a pencil sketch), and x1, a room photo that is not a plan.
- **Ground truth**: the executor traced every plan (rooms as inner contours, 76 openings as segments with their type, expected warnings);
  the owner checked n2, c3 and h1.
- **What the model sees**: the sheet as a PNG, long edge at most 2576 px (a PDF page drawn at 2576 px). Structured output
  (`output_config.format`, our draft schema), adaptive thinking, streaming.
- **Metrics**:
  - *cover*: IoU of all rooms together against the truth (4 px cells);
  - *room IoU* and *rooms found*: each truth room matched to a drawn one, found at IoU ≥ 0.5;
  - *area error*: median of |drawn area at the draft's scale − labelled area| / labelled area;
  - *scale error*: against the traced scale;
  - *openings found*: right type, middle within 2% of the sheet's long edge; *right of drawn* is the share of drawn openings that match;
  - *warnings*: counted only when backed by the drawing (h1: the podium drawn as its own room, IoU ≥ 0.5; h3: kind `sketch` with rooms);
  - *valid plan*: after our tidying (repeated and collinear points removed, pixels to mm), `parsePlan` accepts the plan,
    every room is a simple polygon and no two rooms overlap by more than 5% of the smaller one;
  - cost in USD, time from request to the last token.
- Scripts: `scripts/measure/plans/` (commands in `CLAUDE.md`). Answers, scores and the ledger stay in the dataset folder.

## Stage 1: models (one run, prompt A, picture)

| Model | Cover | Room IoU | Rooms found | Area error | Scale error | Openings found | Warnings | Valid plan | USD/plan | s |
|---|---|---|---|---|---|---|---|---|---|---|
| Opus 5.5 high | 89% | 86% | 91% | 9% | 1% | 78% | 2/2 | 11/11 | 0.064 | 22 |
| Sonnet 5.5 high | 84% | 73% | 83% | 54% | 34% | 48% | 1/2 | 8/11 | 0.022 | 9 |
| Haiku 5.5 medium | 82% | 72% | 76% | 17% | 11% | 46% | 1/2 | 10/11 | 0.002 | 12 |

Sonnet was dropped (owner). Opus failed on n1 (cover 26%): a busy brochure sheet, rooms shifted and shrunk.

## Stage 2: prompt, effort, input form, the zoom tool (one run each)

| Variant | Cover | Room IoU | Rooms found | Area error | Openings found | Valid plan | USD/plan | s |
|---|---|---|---|---|---|---|---|---|
| Opus high, A, zoom tool | 97% | 90% | 95% | 3% | 94% | 11/11 | 0.103 | 29 |
| Opus high, B | 95% | 89% | 95% | 5% | 87% | 11/11 | 0.075 | 27 |
| Opus medium, A | 89% | 86% | 91% | 6% | 73% | 11/11 | 0.054 | 18 |
| Haiku medium, B | 64% | 52% | 44% | 30% | 38% | 10/11 | 0.002 | 14 |

- Prompt B adds a procedure: labels first, then the scale, then the drawing, then a check of areas and overlaps.
- The zoom tool lets the model ask for any rectangle of the sheet, shown enlarged.
- Opus medium fails n1 like Opus high A.
- B makes Haiku worse: n1, n2, h1 and h3 fall apart.
- **PDF block vs picture** (h1 and h2, once per model): Opus 94/93% cover from the PDF against 97/94% from the picture, and fewer openings on h2;
  Haiku goes both ways. The PDF block is not better, so there is no separate PDF branch: the model gets the page as a picture (owner, 2026-12-06).

## Stage 3: repeatability, tiles, B with zoom

Three runs of each variant: round 1 of zoom and of B is stage 2's run. The exception is B with zoom: one run, because three would not fit the budget.
**Tiles** is the owner's variant without a tool. The browser cuts the sheet beforehand, and the whole sheet plus four quarters go in one request.
Each quarter is 55% of each side, so neighbouring quarters overlap by a tenth of the sheet. A quarter is enlarged to 2576 px on its long edge,
within 3.75 megapixels and at most 3 times. Each picture is preceded by a line saying where it lies on the sheet,
and the answer is in the whole sheet's pixels.

| Variant (Opus 5.5 high) | Runs | Cover | Room IoU | Rooms found | Area error | Scale error | Openings found | Openings right of drawn | Not-a-plan invented | Warnings | Valid plan | USD/plan | s (median / max) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **A, tiles** | 3 | 96% | 93% | 98% | 3% | 0% | 93% | 93% | 0/3 | 6/6 | **33/33** | 0.14 | 27 / 53 |
| **A, zoom tool** | 3 | **97%** | 91% | 95% | **1%** | 0% | 93% | 93% | – | 6/6 | 32/33 | 0.10 | 28 / 48 |
| B | 3 | 95% | 90% | 97% | 5% | 1% | 87% | 90% | 0/3 | 6/6 | 33/33 | 0.075 | 25 / 49 |
| B, zoom tool | 1 | 93% | 89% | 94% | 4% | 0% | 94% | 92% | – | 2/2 | 11/11 | 0.115 | 29 / 67 |

Each run's means (cover / openings found):

| Variant | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| A, tiles | 96% / 93% | 96% / 93% | 96% / 93% |
| A, zoom | 97% / 94% | 97% / 93% | 97% / 94% |
| B | 95% / 87% | 95% / 87% | 95% / 87% |

### Reading

- **Repeatable.** The means do not move between runs. On one plan, cover moves at most 3 points between runs with tiles, 4 with zoom and 5 with B.
- **Tiles and zoom are equal within the noise.** Cover is 96% against 97%, openings 93% against 93%, and n1 is 97-99% with both.
  Tiles found a few more rooms (98% against 95%); zoom gave the more exact areas (1% against 3%).
  The one clear difference is c2, a 577 px picture: tiles give 87% cover and 90% of openings, zoom 96% and 100%.
  Its quarters were enlarged only 3 times (the cap), while zoom enlarges a small part much more. *Not measured:* a higher cap for small sheets
  costs little (c2's request cost 0.11 USD) and may close that gap.
- **Small sheets without the cap (checked after the report, owner's request).** c2 three times, quarters enlarged to the model's limit
  (7.9 times, 2500 × 1500 px): cover 96%, 88%, 95% (mean 93%, against 87% with the 3× cap and 96% with zoom), openings 100% in every run
  (90% with the cap), every answer a valid plan; 0.15 USD per attempt, like a large sheet. So the product rule is: **every quarter is enlarged
  to 2576 px on its long edge within 3.75 megapixels, whatever the sheet's size.**
- **B without help** is the cheapest and nearly as good on rooms. It falls behind on openings (87%), most on the small sheets:
  c1 56% and c2 73% of openings, against 100% with zoom.
- **B with zoom is no better than either alone.** Its cover is lower, h1 fell to 59% once, and it is the slowest. Not worth its complexity.
- **Valid plan.** One answer of 33 with zoom (n1) failed the overlap check: two rooms overlap by more than 5%, while cover was still 97%.
  S3's conversion (snapping shared walls) is meant to repair exactly this; nothing else failed.
- **Hard cases.** h1's openings stay at 67-72% in every variant: the passages through the podium's planters and steps.
  h2's stay at 75%: the doors of a commercial plan without swings. The podium warning, the sketch warning and "not a plan" were right in every run.
- Answers to the same picture within 5 minutes reuse the prompt cache: zoom's run 3 cost 0.78 USD against 1.13-1.19.
  The prices above are without that cache, as for one person's single attempt.

## How each option would run in the product

The Worker has 10 ms of CPU per request (free plan), so it can neither cut nor scale pictures. Everything about pictures happens in the browser.

**Tiles (one request).** The browser draws the sheet on a canvas, cuts the four quarters, enlarges them and encodes them as PNG
(measured as PNG; lossy WebP may soften thin lines). It uploads the five files with the underlay to our storage.
The Worker sends one request with five signed URLs, the same flow S2 already plans: one request, streamed through,
a copy kept so a closed tab does not lose the result. Cost about 0.14 USD per attempt; time 27 s median, 53 s at most.

**Zoom tool (rounds between the browser, the Worker and the model).** The model asked for 1.1 looks per plan on average (0-2):
- none on 7 of 33 answers;
- one on 17;
- two on 9.

Each look is a round:
1. The Worker's stream ends with `tool_use` (a rectangle).
2. The browser cuts and enlarges that rectangle on a canvas and uploads it.
3. The browser calls the Worker again.
4. The Worker sends the whole conversation back to the model, with the cache: the earlier turns, thinking blocks included, plus the new picture as a `tool_result`.

Cost about 0.10 USD per attempt (the cache keeps the repeated sheet cheap). The model's time is the same as tiles (28 s median).
Each round adds an upload and a new request, about 1-3 s (estimated, not measured).
What it costs in design:
- **The browser is part of the generation.** If the tab closes or the connection drops while the model waits for a look,
  the generation stops. It can no longer finish on its own and be offered later, which the plan promises;
  we would have to keep it and resume it, or give the attempt back.
- The conversation between rounds (the model's turns with signed thinking blocks) must be kept on the server, or passed through the browser.
- One attempt becomes 1-3 API calls, each counted and each a place to fail. The "no tools" line in the plan's corner cases changes:
  the tool can only show parts of the same picture, so it adds nothing to prompt injection, but it must be validated like any input.
- Doing the crop on Cloudflare instead (Image Transformations) needs a zone of our own domain; `workers.dev` has none. Not verified, and not needed now.

## Options

1. **Opus 5.5 high, prompt A, tiles in one request (recommended).**
   - Quality as good as the zoom tool: cover 96%, openings 93%, every answer a valid plan in 3 runs, n1 solved.
   - The simplest backend: one request, no rounds, nothing waits on the browser.
   - Costs 0.14 USD per attempt. 5 attempts per person cost at most about 0.7 USD; 100 USD a month pays for about 700 attempts including our tests.
   - Very small pictures need the quarters enlarged to the full limit (checked on c2, above); then every attempt costs about 0.15 USD.
2. **Opus 5.5 high, prompt A, zoom tool executed by the browser.**
   - Measurably the same quality, the best areas (1%), and a third cheaper (0.10 USD).
   - Costs the most to build and run safely: rounds, kept conversation, a generation that depends on an open tab.
   - Worth it only if spend per attempt becomes the main limit.
3. **Opus 5.5 high, prompt B, one picture.**
   - Cheapest (0.075 USD) and simplest; rooms almost as good (cover 95%).
   - Misses more openings (87%; 56% and 73% on the two small pictures), so people fix more by hand.
   - A fallback if the tiles' upload proves a problem on phones.

Not recommended:
- Haiku: cover 64-82% and openings under 50%.
- Sonnet: worse than Haiku on scale and area.
- Opus medium: fails the busy brochure.
- The PDF block: not better than the page's picture.

## For the next slices

- **S2**: one request with the five pictures by signed URL; `max_tokens` 16000 was never reached (the longest answer had about 5000 output tokens).
- **S3**: snap shared walls, so the rare overlap (1 in 33) is repaired. Then compare areas with the labels: the drafts' scale is within 1%,
  so area warnings will mean something.
- **S4, dependencies**: the browser needs a PDF renderer anyway. The underlay takes only PNG, JPG and WebP, and the model gets the page as a picture.
  Options:
  - **`pdfjs-dist` (Mozilla's PDF.js, Apache-2.0), loaded lazily only when a PDF is chosen (recommended).** It draws a page on a canvas at
    2576 px on the long edge (as S0 did), gives page thumbnails for picking, and reports a password-protected file clearly.
  - `react-pdf`: a React wrapper around the same PDF.js. It adds a layer we do not need; we draw one page to a canvas, not a viewer.
  - MuPDF in WebAssembly: renders well but is AGPL, which does not fit a closed paid product without a commercial licence.

  Rendering on the server is ruled out by the Workers' CPU limit. The tiles need no library: canvas, `createImageBitmap` and `toBlob` are enough.

## Regression set (owner, 2026-12-06)

The S0 scripts and the 11 truths stay as the regression set: any change of the prompt, the model id or the way pictures are prepared is run
on all 11 plans again (`run.ts --tiles --tile-cap=none`, then `score.ts`) and must hold the bar of the chosen option: cover at least 95%,
openings found at least 90%, every answer a valid plan after tidying, the two warnings backed, nothing invented on the control picture.
The model is named by its exact id (`claude-opus-5-5`), never by an alias for the latest one. A run costs about 2 USD (12 requests; 1.7 before the outline).
The n1 answer whose two rooms overlap is kept outside the repository as a test case for S3 (the conversion must snap the shared wall and repair it).

## Regression run: warning codes and the outline (S3, 2026-12-06)

The prompt and the schema changed for S3 (`docs/plans/2026-12-06-plan-from-photo-s3-conversion.md`): warnings carry a code
(`other-levels`, `height-step`, `sketch`, `curved-walls`, `cut-off`, `other` with the model's sentence) and the draft has the outline,
the outer face of the walls around the apartment. One run of the 12 pictures (`run.ts --tiles --tile-cap=none --budget=3`, stage 4),
scored with the product's conversion (`fromDraft`):

| | cover | room IoU | rooms found | openings found | valid plan | warnings said and drawn | control invented | USD | s/answer |
|---|---|---|---|---|---|---|---|---|---|
| bar | ≥ 95% | | | ≥ 90% | all | 2/2 | no | | |
| stage 4 | 96% | 95% | 100% | 94% | 11/11 | 2/2 | 0/1 | 2.04 | 37 |

- The bar holds. Cover after conversion is 96% too. The run cost 2.04 USD (the outline makes the answers longer): a regression run is about 2 USD now.
- The model drew an outline on all 11 plans. The exterior thickness from it is 240-600 mm on the plans with a scale, 200 mm (the floor of
  the range) on the three without one, where millimetres mean nothing until the person calibrates.
- 21 warnings had the code `other`. About a quarter say there is no scale (ours, `no-scale`, says it already) and four doubt the scale it
  used; the rest are specific to the sheet (a shaft left out, an open space drawn as one room, a cellar listed but not drawn). A code for
  "check the scale" would turn the most common of them into our own text; not done, it is the owner's call.
- Over all 173 stored answers of S0 and this run, the conversion gives a valid plan every time; cover falls by 0.6 points on average
  (chosen variant: 0.3, at most 2), and the n1 answer with two rooms overlapping comes out valid.
- Spent on the measurement in all: 16.45 USD (S0 14.41, this run 2.04).

## Regression run 2 (scale-doubt), 2026-12-07

The prompt moved into the product (`src/server/planDrafts/prompt.ts`; the measurement reads it from there) and gained the warning code `scale-doubt`
("the sheet's numbers disagree with each other or with the areas: check the scale"). One run of the 12 pictures (`run.ts --tiles --tile-cap=none --budget=2.4`, stage 5):

| | cover | room IoU | rooms found | openings found | valid plan | warnings said and drawn | control invented | USD | s/answer |
|---|---|---|---|---|---|---|---|---|---|
| bar | ≥ 95% | | | ≥ 90% | all | 2/2 | no | | |
| stage 4 | 96% | 95% | 100% | 94% | 11/11 | 2/2 | 0/1 | 2.04 | 37 |
| stage 5 | 96% | 90% | 95% | 94% | 11/11 | 2/2 | 0/1 | 2.02 | 36 |

- The bar holds. Room IoU and rooms found are lower than in stage 4 (one run each; a single plan moves a mean by several points), cover is the same.
- `scale-doubt` came 5 times on 4 of the 12 answers; `other` fell from 21 to 16.
- One live call of the product's own code (`scripts/plan-drafts/live-check.ts`: the request checks and `generateDraft`, as the Durable Object runs them) on one plan of the set:
  `done`, 40 s, about 26 000 tokens in and 3 900 out, 0.18 USD, a valid plan after conversion.
- Spent on the measurement in all: 18.65 USD (this run 2.02, the live call 0.18).

## Regression run 3 (pack 6-12), 2026-12-12

The prompt asks for a short id per room, room names without the brochure's numbers (a room named only by a number gets a plain name),
each door's `leaves` (single, double, sliding), `opensInto` (a room's id or "outside") and `hingeEnd`, the warning code `dashed-partition`,
the warnings' sentences in the person's language (`--locale=cs` here), and, at first, the scale's other `readings`.
The truths now say which way each door opens (into which room, hinged at which end; sliding and double doors are not scored for the hinge),
and `score.ts` gives a table of doors. One run of the 12 pictures (`run.ts --tiles --tile-cap=none --budget=2.4 --locale=cs`, stage 6;
the budget stopped it before the control picture, which was run alone):

| | cover | room IoU | rooms found | openings found | valid plan | warnings said and drawn | control invented | USD | s/answer |
|---|---|---|---|---|---|---|---|---|---|
| bar | ≥ 95% | | | ≥ 90% | all | 2/2 | no | | |
| stage 4 | 96% | 95% | 100% | 94% | 11/11 | 2/2 | 0/1 | 2.04 | 37 |
| stage 5 | 96% | 90% | 95% | 94% | 11/11 | 2/2 | 0/1 | 2.02 | 36 |
| stage 6 | 89% | 81% | 86% | 86% | 11/11 | 2/2 | 0/1 | 2.12 | 36 |
| stage 6 without its failed plan | 95% | 88% | 95% | 95% | 10/10 | 2/2 | 0/1 | | |

Doors (the product's conversion; "before" is stages 4 and 5 as the product read them before this pack, every door to its default):

| | doors scored | opens into the right room | hinge on the right side (one leaf) | both right (one leaf) | made sliding |
|---|---|---|---|---|---|
| stage 4, before | 42 | 48% | 58% | 29% | 0 |
| stage 5, before | 42 | 48% | 53% | 26% | 0 |
| stage 6 | 34 | 94% | 91% | 85% | 4 |

- The bar does not hold on stage 6: one plan was drawn in a frame 0.89 times the sheet's (right shapes, wrong place; cover 26%), the
  failure the plan had without tiles in S0 and never with them (stages 3-5, five answers). Two more answers of it with the same prompt:
  one right, one the same failure; another plan's lower cover (86%) did not repeat (97%).
  Three answers of it without the line asking for the scale's other readings were all right (cover 98%), so that line is out of the prompt
  again; the schema keeps the field and the model still fills it. A whole run of the prompt as it stands now is still to do (about 2 USD; it needs the owner's "yes").
- Doors: the direction is right far more often (both parts right 85% against 26-29%). Rooms are matched by id; a wide door (over 1100 mm, with a scale)
  becomes sliding; a door the draft gives no direction keeps the default and is counted in the warning `door-direction`.
- Room names came without the brochure's numbers on every plan, in Czech; the warnings' sentences came in Czech. `dashed-partition` came on one of the two plans
  with a dashed partition (the other said nothing). `scale-doubt` came 3 times, `other` fell to 12 (16 in stage 5).
- Over all 212 stored answers the conversion gives a valid plan every time; cover falls by 0.65 points on average (worst 8).
- Spent on this pack: 3.66 USD (stage 6: 2.12; two more answers of the failed plan and one of the other: 0.70; three answers without the readings' line: 0.84).
  On the measurement in all: 22.31 USD.

### Regression run 4 (pack 6-12, the prompt as it stands), 2026-12-12

The prompt of run 3 without the line asking for the scale's other readings; the owner's "yes" for the full run (2026-12-12).
One run of the 12 pictures (`run.ts --tiles --tile-cap=none --budget=2.6 --locale=cs`, stage 9):

| | cover | room IoU | rooms found | openings found | valid plan | warnings said and drawn | control invented | cover after conversion | USD | s/answer |
|---|---|---|---|---|---|---|---|---|---|---|
| bar | ≥ 95% | | | ≥ 90% | all | 2/2 | no | | | |
| stage 5 | 96% | 90% | 95% | 94% | 11/11 | 2/2 | 0/1 | | 2.02 | 36 |
| stage 6 | 89% | 81% | 86% | 86% | 11/11 | 2/2 | 0/1 | | 2.12 | 36 |
| stage 9 | 97% | 90% | 95% | 94% | 11/11 | 2/2 | 0/1 | 96% | 2.17 | 38 |

| doors | scored | opens into the right room | hinge on the right side (one leaf) | both right (one leaf) | made sliding |
|---|---|---|---|---|---|
| stage 6 | 34 | 94% | 91% | 85% | 4 |
| stage 9 | 38 | 95% | 89% | 84% | 4 |

- The bar holds. n1 came out right (cover 99%; 26% in stage 6), and every plan is at 93% or more (c2 86% in stage 6, 97% now).
- Doors hold too (the owner's line for this run: both parts right on at least 80%).
- So `feat/plan-pack-draft` goes into `dev` (through `feat/plan-pack-6-12`).
- Spent: 2.17 USD; on the measurement in all: 24.48 USD.

### Proposal: turning a door on the Check step

Built on 2026-12-14 (the owner's variant A, `docs/PLAN.md`), with two changes: the first press changes the hinges, not the side (stage 9:
hinges right at 89 %, the room at 95 %), and the turn is put on the converted plan, not on the draft, so it works where the draft names no room.
The proposal as it was:

85% of doors right still leaves about one door in seven per flat to fix, and today that is done in the editor. On the Check step the preview
could take a click (or Enter on a door in a list of doors) on a door to turn it to its next state: the other side, then the other end, then
back, with the swing drawn as in the editor. The turn is kept as a change to the draft (`opensInto` and `hingeEnd` of that opening, by index)
and applied by `convertDraft` before `fromDraft`, so nothing new is stored and Undo is not needed beyond "click again". A door counted in
`door-direction` is marked on the preview until it is turned or the person goes on.

## Limits of this measurement

- 11 plans: enough to rank the options; a single plan moves a mean by several points.
- One person traced the truth, and the owner checked three of the tracings.
- The time is the model's; uploads and our server are not in it.
- Tiles' cap and format were set once, not tuned.
