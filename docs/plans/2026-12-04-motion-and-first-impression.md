# The wrapper: motion and the first impression

Status: idea, recorded 2026-12-04. The owner agreed with the principle below (two layers). Nothing is built yet:
the first step is a short spec and mockups for the owner, then questions, then slices. Decision log: `docs/PLAN.md`, 2026-12-04.

## Why

The planner's logic is strong (plan, real sizes, products, budget, catalogue, 3D). What is missing is the
feeling: the first screen does not make anyone stop, and in the editor most changes simply happen, without
showing what happened. Before and while we invite the first users, the product should look as careful as it works.

## Where the idea comes from

Two Instagram reels the owner found (2026-12-04):

1. gospodi.mda, "GitHub is your best design library": the "secret sauce" of Awwwards-style sites is three
   open-source tools: **Lenis** (smooth scroll), **GSAP** (animation of any complexity, now free with all plugins),
   **Vanta.js** (animated three.js backgrounds for the first screen: fog, waves, clouds).
2. kopp, "7 hero sections that don't feel like AI slop": the first screen as a short reveal instead of
   "headline, line of text, two buttons, row of logos": a logo animation and a small frame that grows into
   the hero; a hero that shrinks as you scroll; letters sliding into place, then the logo moving up to reveal
   the page; a circular reveal; a video inside an abstract shape.

Next to them in the feed, the same author's "unslop" checklist for AI-built pages: no tiny all-caps line above
the headline, 3-4 font sizes on the whole page, real images, one thing people can play with, a real hover on buttons.

## The principle: two layers

1. **The home page** (`/`, `/cs`): the first impression. Here reveal-style motion works and is worth effort.
2. **The app** (editor, catalogue, projects, account): motion explains what happened (where a thing came from,
   where it went, what changed). People get hooked by "wow" moments in their own work, not by decoration.

## What we already have (do not build twice)

- Tokens: `--duration-fast|base|slow`, `--ease-enter|move` in `src/styles.css` (0 ms under reduced motion);
  the same values in Motion units in `src/features/catalogue/motion.ts` (`MOTION`), kept equal by a test.
- Motion (`motion` 14) loaded lazily: `CatalogueMotion` (`LazyMotion` + `domAnimation`, `strict`, `m`).
- "Choose": `ChoiceFlight` (the product photo flies from its card to the item, the outline turns into the product's size).
- Room budget panel slides in (`RoomBudgetPanel`).
- States: `Skeleton` (shimmer), `LoadingState` (shows after 300 ms), `EmptyState` + `EmptyMark`, `ErrorState`.
- Home page: `HomeStepper` with six step pictures (`stage-in`, `furnish`); nothing moves on by itself (owner, 2026-12-04, WCAG 2.2.2).
- Feedback thank-you with a drawn tick.
- 3D view loaded lazily (`ModelWorkspace` -> `PlanView3D`, react-three-fiber and drei).

## Technologies

Use:
- **Motion** (`motion`, already a dependency) for anything in React that needs state, layout or shared-element
  moves: `m` inside `LazyMotion`, `layoutId`, `AnimatePresence`, springs for "landing" moments.
- **CSS** keyframes and transitions with the shared tokens for simple enters, hovers and pictures
  (works in prerendered HTML before hydration).
- **View Transitions API** for moves between screens (TanStack Router `viewTransition` on navigation;
  `view-transition-name` on the element that continues). Browsers without it just navigate.
- **react-three-fiber / drei** (already there) for camera moves in 3D.
- **CSS scroll-driven animations** (`animation-timeline: view()`) only as progressive enhancement on the home page,
  never needed for the page to make sense.

Not now (decided 2026-12-04):
- **Lenis**: it takes over scrolling; that fights pan and zoom in the editor, changes how keyboard and assistive
  tech scroll, and the home page does not need it.
- **GSAP**: a second animation library next to Motion. Only if a concrete home page effect cannot be done with
  Motion and CSS, with that reason written down (rule: no dependency without a reason).
- **Vanta.js**: generic animated backgrounds that do not fit the "paper notebook" style of `docs/DESIGN.md`,
  and three.js on the prerendered home page for decoration. Our own plan and 3D are better material.

## Rules

- One set of tokens for the whole app: move `MOTION` out of the catalogue (for example `src/lib/motion.ts`),
  keep the CSS tokens and the test; add named springs (`land`, `settle`) and a longer `reveal` duration for the home page only.
- Only `transform` and `opacity` move (and SVG stroke drawing on the home page). No layout shift: CLS stays < 0.1.
- Under `prefers-reduced-motion` everything shows its final state at once; no information lives only in motion.
- Nothing moves by itself for more than 5 s; a reveal plays once per visit and can be skipped (a click or a key ends it).
- Motion never blocks input: every animation can be interrupted, and the action is done when the user acts, not when the animation ends. INP stays < 200 ms.
- No preloader on the home page (it is prerendered; a preloader would only delay LCP). The home page reveal starts on first paint;
  3D, if used, loads after it and the page is complete without it.
- Decorative motion is `aria-hidden`; focus is never moved by an animation.
- `docs/DESIGN.md` gets a "Motion" section with all of the above; its rule "200 ms for UI, springs only for marks and the hero" stays.

## Layer 1: the home page

- **H1. The plan draws itself** (the hero; recommended). The brand's dimension line (under "in" in the logo)
  extends and becomes a wall; the rooms are drawn line by line; dimension numbers count up; furniture lands with a
  short spring; optionally the plan tilts and rises into 3D. Under 5 s, once, skippable. SVG + CSS for the drawing,
  Motion for the landing, the 3D tilt only after first paint. It is the "expanding hero" idea made from our own product.
- **H2. One thing to play with**: a small plan on the home page where a sofa can be dragged and the page says
  "fits" / "does not fit" (the same domain functions as the editor). Prerendered as a still picture, interactive after hydration.
- **H3. "Unslop" pass** over the home page: count font sizes (3-4), remove small captions that do not help,
  real hover on buttons, consider real product screenshots next to the drawings.
- **H4. The logo mark as the loading picture** where there is a real wait (opening a project, loading 3D),
  shown through `LoadingState` (after 300 ms), not as a splash screen.

## Layer 2: moments in the app

- **A1. Projects -> editor**: the project card grows into the editor (View Transitions, shared name on the card and the canvas frame); back the other way.
- **A2. Plan <-> 3D**: the camera starts from the top view that matches the plan and moves into perspective (and back), instead of a cut.
- **A3. Placing furniture**: the item lands with a short spring; snapping to a wall or a neighbour shows a brief pulse
  on that edge; an overlap shows as a soft red outline that fades in (no shaking).
- **A4. Choose** (extends `ChoiceFlight`): after the flight, the cart sum in the header and the room budget roll to the new number.
- **A5. Budget and shopping list**: the room budget bar fills to its new level; "bought" draws a strike-through.
- **A6. Empty states**: small drawings in the style of DESIGN.md's character marks (`EmptyMark`) for an empty project,
  an empty shopping list, no search results.
- **A7. Panels, dialogs, menus**: one consistent enter and exit (same tokens) everywhere, not only in the catalogue.
- **A8. First successes**: the first closed room shows its area appearing; the first product shows a small "added to your list" note. Quiet, once.

## Order

1. **M0, spec and mockups**: inventory check, the "Motion" section for DESIGN.md, token move, HTML mockups in
   `docs/mockups/` for H1, A1, A2 (each a short loop the owner can watch). Questions to the owner, 2-3 options each.
2. **M1, quick wins**: A7, A1, A4, A5.
3. **M2, home page**: H1, H2, H3, H4.
4. **M3, editor moments**: A2, A3, A6, A8.
5. **M4, measurement** (below).

Each slice: tests for pure logic (for example the "fits" check of H2, number rolling), e2e with reduced motion on,
axe in e2e, before/after screenshots for the owner.

## Measurement

- Core Web Vitals before and after on the home page and the editor: LCP, INP < 200 ms, CLS < 0.1; JS size of the home page.
- Funnel (`product_events`): home -> editor, first item placed, first product added, shop click; compare the weeks before and after.
- First 5-10 users: one question in the feedback form or the interview, "what do you remember from the first minute?".

## Open questions for the owner (in M0)

- Hero: H1 "the plan draws itself" (recommended), a recorded video of the product inside a shape, or strong typography with only a logo animation.
- Does the hero end in 3D, or stay a flat plan?
- Timing against inviting the first users: M0-M1 (and H1) before the invitations, or invitations now and the wrapper in parallel.
- Dark mode: later (the editor canvas has its own theme), or part of this milestone.

## Sources

- Lenis: https://github.com/darkroomengineering/lenis
- GSAP: https://github.com/greensock/GSAP
- Vanta.js: https://www.vantajs.com
- The two reels: https://www.instagram.com/reels/DfE8eApNWXO/ and https://www.instagram.com/reels/DggLclwKmJR/
