# First users' feedback, round 1: brief

Date: 2026-12-16. Owner: Oleh. Written with the reviewer (Claude chat) for the implementing agent.
Status: owner agreed to all five points and their priority (chat, 2026-12-16). Turn this into
`docs/reviews/2026-12-16-first-users.md` (the raw feedback plus decisions) and work through the stages below.

Rules as always: options with a recommendation where a choice is open, then wait; a branch per change from
`dev`; no push, merge or deploy without the owner's "yes"; en and cs for every string; keyboard and screen
reader support; mobile view mode; tests first for pure logic; one component per file; log decisions in
`docs/PLAN.md`.

## The feedback (owner's notes, condensed)

1. On the home page almost nobody presses "Next step" in the stepper demo, especially on phones.
   Idea: play it automatically, so visitors see it as an animation.
2. The style quiz is a good idea but not precise enough: a choice between, for example, loft (industrial) and
   Scandinavian minimal does not tell enough about the person. Better photos, and a better mechanic.
3. Sizes and the start of a project are hard for someone who opens the editor without reading anything
   (the owner had the same trouble himself). Idea: ask the area of the flat first and create a box of the right
   size, so the person only draws the inner walls and places furniture. Optional, as a template; some people
   will still start from scratch. Plus more interactive hints and tooltips.
4. Look at Sweet Home 3D (made for ordinary people to draw a flat and place furniture) and SketchUp (more
   advanced) and adopt what works.
5. Owner's addition: simple event analytics without cookies (clicks, steps of creating a project) to see where
   people drop off. Must be done before paid ads and before the app is sent to a realtor the owner knows.

What exists already (check the code, this list is from a quick look):
- Home stepper demo: `src/features/home` (`HomeStepper.tsx`, `useStepper.ts`, `stepper.ts`, `steps.ts`,
  `demo/` with `timing.ts`, `pictures/`).
- Quiz: `src/domain/taste` (`styles.ts`: 8 styles, palette and material tags, the last two tied to the plan
  schema; `quiz.ts`: `QUIZ_VERSION = 1`, 8 rounds of 4 photos, 6 living, 1 bedroom, 1 kitchen; `score.ts`,
  `match.ts`), `src/features/taste`, photos in `public/quiz/` with `SOURCES.md`.
- Funnel events: `src/features/events/track.ts` and `src/server/events` (decision of 2026-12-03). They are
  sent only for a signed-in account. Guests, who are most home-page and quiz visitors, are not counted at all.
- Editor onboarding: `src/features/projects/gettingStarted*.ts`, `useEditorGettingStarted.ts`; `Hint`,
  `?` shortcut list; plan from picture is offered when a project is created.

## Order of work

| Stage | What | Output |
|---|---|---|
| 0 | Review doc from this brief | `docs/reviews/2026-12-16-first-users.md` |
| 1 | Home demo plays by itself (point 1) | code, small release |
| 2 | Guest events, so we have a baseline before changing onboarding (point 5) | options first, then code |
| 3 | Start of a project: three ways, template, hints (point 3, with point 4's findings) | design doc with options, then code |
| 4 | Quiz v2 (point 2) | design doc and photo sheet, then code |
| 5 | Larger ideas from Sweet Home 3D and SketchUp (point 4) | design doc only |

Stages 0 and 1 can start right away. For stages 2 to 5, write the design or the options first and wait for the
owner. Stage 2 comes before 3 and 4 on purpose: without it we cannot tell whether the new start and quiz help.

## 1. Home demo plays by itself

Behaviour:
- The stepper advances on its own, about 4 to 5 s a step (tune against `demo/timing.ts` so each step's own
  animation finishes first); the progress bar shows the time left of the current step.
- Any click, tap, key or swipe in the demo stops autoplay for good on this page; from then on the visitor steps
  through by hand, as now.
- Pauses while the demo is off screen (IntersectionObserver) and while the tab is hidden.
- `prefers-reduced-motion: reduce`: no autoplay, the demo stays as it is now.
- A visible pause/play control (WCAG 2.2.2: moving content longer than 5 s must be pausable), labelled in en and cs.
- After the last step: stop on it (no endless loop), or loop once more at most. Pick one and say why.
- Works in the mobile layout, which is where the owner saw the problem.

Also from the owner's screenshot: in step 1 "Your style" the demo shows four plain coloured tiles. To a visitor
this reads as "the pictures did not load". Use real small quiz photos (they already exist in `public/quiz/`),
or explain in the report why the tiles are intentional.

Tests: the stepper logic (advance, stop on interaction, reduced motion, off screen) as pure functions with fake
timers; one e2e that autoplay advances and that a click stops it.

## 2. Events without cookies, for guests too

The owner's goal: see where people drop off, from the first visit to a placed piece of furniture. Must be in
production before paid ads and before the realtor gets the link. Add it to `docs/PLAN.md` with that condition.

The gap: today's events only count signed-in accounts. Guests on the home page, in the quiz and in a local
project are invisible, and those are the steps we want to improve.

Requirements:
- No cookies, nothing written to the visitor's device for analytics (localStorage and sessionStorage count as
  storage under ePrivacy too), no IP or user agent stored, no fingerprinting. Then no consent banner is needed.
  The owner is not a lawyer; say in the report what the privacy policy must add (it must still mention it).
- Counts only, by day and event name (optionally the locale and "phone or not" from the viewport width). That
  gives step-by-step drop-off without following any person.
- Cheap on the Worker (10 ms CPU on the free plan) and on Neon. Accept some noise from bots; filter obvious bots
  on the server.
- Shown in the existing weekly funnel next to `/admin/feedback`, guests and accounts side by side.

Options to compare (recommend one):
- A. Extend our own `/api/events` with an anonymous path that only increments a daily counter in Postgres.
- B. Workers Analytics Engine (check what the free plan allows today and how we would query it).
- C. A hosted cookieless tool (Umami Cloud, Plausible): check current free tiers and EU hosting.

Events to cover at least (names are suggestions):
`home_viewed`, `home_demo_interacted`, `home_demo_completed`, `cta_clicked` (which button),
`quiz_started`, `quiz_round_done` (round number), `quiz_done`, `signup_started`, `signed_up`,
`project_start_chosen` (picture, template, scratch), `template_created`, `room_drawn`, `item_added`,
`product_added`, `plan_picture_requested`, `shop_opened`.
Keep the existing account events as they are.

## 3. Start of a project: three ways, a template, hints

The core of round 1: if a person cannot make the plan, nothing else in the product reaches them.

3.1 Choosing how to start. When a project is created (and in an empty project), offer three ways, the same
weight on screen:
1. From a plan picture (photo or PDF). Today a beta by approval: show the honest state (request access, waiting,
   approved, attempts left), never a dead button.
2. From a template: the size of the flat (new).
3. From scratch, as today.

3.2 The template. Inputs:
- Total floor area in m² (required).
- Layout. In cs the Czech dispositions people use when buying: 1+kk, 1+1, 2+kk, 2+1, 3+kk, 3+1, 4+kk, 4+1,
  other. In en: studio, 1, 2, 3, 4 bedrooms, other.
- Optional: the outer width (or the ratio of the sides), since an area alone does not give a shape.
- Ceiling height with a sensible default (2.6 m or 2.7 m; say which and why).

What it creates, options (recommend one, I lean to A first):
- A. One outer box of that area with adjustable proportions, then a guided next step "divide it with walls"
  (`splitRoomByWall` already turns a wall across a room into two rooms). Honest and simple.
- B. A rough layout per disposition: rooms with typical areas (living with kitchen corner, bedrooms, bathroom,
  hall) placed in the box. More value, but it can look wrong and the person must fix it.
- C. A first, B later as "suggest a layout".
Everything created is ordinary rooms and walls, fully editable; one undo step returns to the empty project.

3.3 Hints while working. Borrow SketchUp's inference labels: small labels at the cursor while drawing, such as
"on axis", "midpoint of a wall", "snapped to wall", "2.40 m" (live length), "type a length and press Enter".
Plus:
- A short first-run tour of the editor (3 to 5 steps), skippable, remembered per account or browser (this is
  a functional preference, not analytics), replayable from the help menu.
- Empty states that say what to do next ("Draw the first room or start from a template").
- Hints readable by screen readers (a live region), never only colour, en and cs.
Check how this fits `gettingStarted` and `Hint` before adding anything new.

Also borrow from SketchUp: a tape measure tool, the distance between any two points on the plan, to answer
"will the sofa pass between the table and the wall". Small, and close to our main message (see 3.4).

3.4 Why it matters for marketing: "will it fit" is our strongest message and the first Czech SEO page
(`/cs/vejde-se-nabytek`). The tape measure and the template both serve it.

## 4. Quiz v2

The owner asked the agent to choose the photos. Keep `public/quiz/SOURCES.md` complete.

4.1 Photos. Criteria:
- Pexels or Unsplash only (licences allow commercial use without attribution); record service, photo page,
  author for each. No people, no faces, no brand logos, no visible text.
- Each photo is clearly one style (a second style only where unavoidable, tagged). Rooms of an ordinary flat,
  not villas, hotels or showrooms; ideally the size of a Czech new-build flat.
- Similar framing and light inside a round, so the choice is about style, not photo quality.
- Room types: living room, bedroom, kitchen, plus bathroom or hall if a round needs it.
- Every photo tagged with style, palette and materials (the existing tag lists; changing those lists needs a
  plan migration, see `styles.ts`).
- Sized like today's files (WebP or AVIF, same sizes); total weight of the quiz no larger than now unless
  explained.
- Before wiring them in, make a contact sheet (one HTML page or image grid by round) and attach it to the
  report. The owner reviews it on preview with the rest; he does not need to approve each photo in advance.

4.2 Styles. Today: Scandinavian, Japandi, Minimal, Mid-century, Industrial, Boho, Classic, Rustic.
Propose whether to add "Modern" (contemporary, probably the most common look of Czech new builds) and anything
else, with reasons. Keep it at most 10. Note what changes for catalogue products if they carry style tags.

4.3 Mechanic. Proposal (show it as options if you see a better one):
- Round set 1, broad: as today, a grid of 4, pick 1 or 2, plus "none of these".
- Tie-breaker: when the top two styles are close (define "close" in `score.ts` terms), one or two A/B rounds
  between just those two, for example industrial versus Scandinavian, the case the users named.
- Short attribute rounds: palette (light, warm, dark, colourful) and materials, as swatches or close-ups.
- Result screen with editable weights (sliders or "more / less of this" per style), so a person can correct it.
  Changing the weights updates the profile like a finished quiz.
- Length: about 60 to 90 seconds; say how many screens.
- Later (not in this stage): rating real catalogue products, like or dislike, which ties the taste directly
  to what we recommend.

4.4 Compatibility. `QUIZ_VERSION` goes to 2. Profiles from version 1 stay valid (the catalogue's
"by taste" sort must keep working); say whether a person is asked to redo the quiz. Server side
(`src/server/taste`) too. Tests for scoring, the tie-breaker rule and the migration of stored profiles.

## 5. Sweet Home 3D and SketchUp: what else to adopt

Research task, design doc only, no code: `docs/superpowers/specs/2026-12-xx-ideas-from-sweet-home-and-sketchup.md`.
Compare with what we have (plan image with scale, openings cut into walls, typed exact lengths, 3D walk).
Look at least at:
- Sweet Home 3D: walls first, then a double click inside closed walls creates the room. Our model is the
  opposite (a room is its inner contour, walls are derived). Many people think in walls, and the owner himself
  found sizes hard. Options: (a) keep our model and add "create a room from the walls around this point",
  detecting an area closed by free walls and room edges; (b) a walls-first mode as a second way to draw;
  (c) leave it. Effort, risks for openings, shared walls and undo.
- Dimension lines drawn by the user, text labels, magnetism with a key to turn it off while dragging.
- SketchUp: the inference engine (covered in 3.3), typing a length during any drag, the tape measure (3.3).
What we should not copy because our users are not CAD users.

## Report back

After stage 1: what changed, tests, a preview link. After each design doc: the options with a recommendation,
the questions for the owner, in Russian, short.
