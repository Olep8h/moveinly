# Catalogue interface, part 2: the panel, the ghost, the page (B8 + C4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The "Find in catalogue" panel in the editor (mockup B), the ghost on the plan, choosing a product with its flight and the move message, and the page `/catalog` (mockup C) with "Put on a plan".

**Architecture:** Everything lives in `src/features/catalogue/` and is loaded lazily (its own chunk with Motion and TanStack Virtual). Pure modules (query building, card status, URL params) carry the logic and the tests; hooks hold the requests (TanStack Query) and the editor store holds what the canvas needs (the open panel, the ghost). Server and domain are part 1 (`docs/superpowers/plans/2026-11-30-catalogue-ui-server.md`, merged).

**Tech Stack:** React 19, TanStack Router/Query/Virtual, Zustand, react-konva, Motion (`motion/react`, `LazyMotion`), Tailwind v4 + shadcn/ui, Paraglide, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-catalogue-ui-design.md`. **Mockups:** https://claude.ai/artifact/Q74kgJeVmocUf7yHmBgFwA — panel `PanelFitList` (B), page `PagePlanFirst` (C).

## Global Constraints

- Owner's mix (2026-11-30): **panel = B** (place summary on top, statuses grouped with an explanation of the room left, a room bar), plus **A's active-filter chips under the sort**; the room bar is never colour alone: it carries the status icon and a mark at the place's limit. **Page = C** (kind tiles "What are you furnishing?", the size on the photo, the main button "Put on a plan", the struck-through price with "the shop's price before the sale"). C's bottom drawer is not used for the panel.
- Light theme only in code; colours from `src/styles.css` tokens and `src/features/editor/theme.ts`; Inter; radii 8/12; hairlines (`docs/DESIGN.md`).
- Motion: only `transform` and `opacity`, 150-250 ms, curves from tokens (`--ease-enter`, `--ease-move`, `--duration-fast|base|slow` = 150/200/250 ms) read by `src/features/catalogue/motion.ts`; `MotionConfig reducedMotion="user"`; Playwright runs with `reducedMotion: 'reduce'`.
- Dependencies (owner's yes, 2026-11-30): `motion` (through `LazyMotion`, only in the catalogue chunk), `@tanstack/react-virtual`.
- Signed in only: signed out, the panel and the page show the invitation (`/account?next=<this path>`).
- Sorts: panel `fit` (default without a profile), `taste` (default with one; disabled with a hint without), `price-asc`, `price-desc`; page the same without `fit` (default `price-asc` without a profile). `discount` is not offered before 2026-12-03.
- Statuses: `fits`, `snug` (with "+N cm" and, for a corner stand-in, "check which side the corner is on"), `unknown` ("the shop does not state the depth"), `no` ("−N cm", hidden unless "Show what does not fit").
- Page size 24; the next page is fetched when 6 cards from the end are on screen; filters wait 250 ms.
- Every action on the selection three ways: the product block, the key `K`, the context menu. Focus returns to the item when the panel closes.
- Every new message key in both `messages/en.json` and `messages/cs.json`.
- One component per file, logic in hooks and pure modules; no file over about 250 lines.
- Owner's corrections (2026-11-30), binding on every task below:
  - **Touch:** no hover on a tablet. The ghost shows on hover, on keyboard focus and on the first tap on a row; "Choose" is its own button in the row (a tap on the row never chooses).
  - **The move message's "Undo"**: the message goes away on any new change to the plan; its "Undo" acts only while the last history step is still the choice of that product, otherwise it does nothing.
  - **The flight's landing point** is in screen coordinates from the stage's transform (`getAbsoluteTransform()` of the Konva stage) plus the canvas's place on the page (`getBoundingClientRect()` of its container), not from `mmToPx` alone; checked with zoom and a panned view.
  - **Rows animate in only on the first load of a result page**, never when the virtual list mounts a row while scrolling.
  - **Errors:** `signed-out`, `too-many`, `invalid` and `unavailable` each get a short plain sentence, and "Try again" where it makes sense (`too-many`, `unavailable`); keys in both languages.
  - **Images** in `ProductRow` and `ProductCard`: a fixed aspect ratio, `loading="lazy"` and `decoding="async"` except the first 4-6 cards, a placeholder background, no layout shift.
- Motion feature set: `domAnimation` (owner's condition). It has no layout animations, so a change of sort or filter cross-fades the list (the old result stays until the new one is there) instead of moving rows to their new places; a FLIP reorder would need `domMax` (about 10 kB more), which needs the owner's yes.

## Review Focus

1. A product with a missing side, a product with `width` 0, and a stand-in deleted while its panel is open: no crash, the panel closes on deletion (test in Task 4).
2. Changing a filter while a page is loading: the late answer of the old filters never replaces the new list (query keys; test in Task 2).
3. Choosing a product, then Undo once: the plan is exactly as before (item size, place, product list, `sizeFromProduct`) (test in Task 5).
4. A product chosen for an item whose stand-in is locked: refused with the notice `locked`, nothing half done (test in Task 5).
6. A tap on a touch screen shows the ghost and never chooses; a second tap on another row moves the ghost (e2e with `hasTouch` in Task 5).
5. `/catalog` opened with hand-edited search params (unknown sort, `kind=sofa%20bed`, negative price): falls back to defaults, never an error page (test in Task 6).

---

### Task 1: Foundations: dependencies, motion tokens, the quiz's way back

**Files:** `package.json` (`motion`, `@tanstack/react-virtual`); `src/styles.css` (motion tokens); create `src/features/catalogue/motion.ts`; modify `src/routes/style.tsx` (`validateSearch` with `next` through `safeNextPath`), `src/features/taste/components/QuizResult.tsx` (the "continue" link goes to `next` when given); `playwright.config.ts` (`use.reducedMotion: 'reduce'`); `CLAUDE.md` (stack line).

**Before anything:** the three items the owner asked to close before part 2 are done (commit `8e17ef7`: the cursor carries a hash of the filters, a mismatch is 400; no height limit above the ceiling; `m.bonami.cz` and other subdomains are the shop's main site and a partner link). `K` is free in `shortcuts.ts` (checked 2026-11-30).

**Interfaces:** Produces `MOTION = { fast: 0.15, base: 0.2, slow: 0.25, enter: [0.2, 0.8, 0.2, 1], move: [0.4, 0, 0.2, 1] }` and `CatalogueMotion` (a `LazyMotion features={domAnimation}` + `MotionConfig reducedMotion="user"` wrapper component, own file).

- [ ] **Step 1: Failing tests:** `src/features/taste/quizNext.test.ts`: `quizNext({ next: '/catalog?kind=sofa' })` → `'/catalog?kind=sofa'`; `quizNext({ next: 'https://evil.test' })` → `'/projects'`; `{}` → `'/projects'`.
- [ ] **Step 2: Run** `pnpm vitest run src/features/taste` — Expected: FAIL. **Step 3:** implement; install the two packages (`pnpm add motion @tanstack/react-virtual`). **Step 4:** PASS; `pnpm build` passes and the editor's chunk does not contain `motion` (`grep -l "LazyMotion" dist/client/assets/*.js` lists only the catalogue chunk once Task 3 exists; here: none).
- [ ] **Step 5: Commit** — `feat(catalogue): motion tokens, the quiz's way back, two dependencies`

### Task 2: Searching from the browser

**Files:** create in `src/features/catalogue/`: `remote.ts` (`searchCatalogue`), `catalogueQuery.ts` (+ test), `useCatalogueSearch.ts`, `useCatalogueMarket.ts`.

**Interfaces:**
- Produces:
  - `type CatalogueFilters = { kinds: string[]; sort: SearchSort; minPrice?: number; maxPrice?: number; palettes: PaletteId[]; materials: MaterialId[]; inStock: boolean; market?: 'cz' | 'sk' }`;
  - `searchBody(filters, place: PlaceLimits | null, outside: boolean, cursor?: string): object` (the JSON body of `POST /api/catalogue`; omits empty lists and undefined);
  - `defaultSort(where: 'panel' | 'page', hasProfile: boolean): SearchSort` (`panel`: `taste` / `fit`; `page`: `taste` / `price-asc`);
  - `searchCatalogue(ownerId, body): Promise<{ market; results: CatalogueCardView[]; nextCursor }>` (rejects with `CatalogueUnavailable('signed-out' | 'other-user' | 'too-many' | 'invalid' | 'unavailable')`);
  - `useCatalogueSearch({ ownerId, filters, place, outside }): UseInfiniteQueryResult` (key `['catalogue', ownerId, body without cursor]`, `placeholderData: keepPreviousData`, `staleTime` 60 s);
  - `useCatalogueMarket(ownerId): { market: 'cz' | 'sk' | null; choose(market): void }` (GET/PUT through `marketRemote.ts`; choosing invalidates `['catalogue']`).
- [ ] **Step 1: Failing tests** (`catalogueQuery.test.ts`): `searchBody` with a place and `outside` → `{ kinds, sort, place: { maxWidth, maxDepth, maxHeight }, outside: true, inStock: true }` and no `palettes` key when empty; `defaultSort` for the four cases; the key of two filter sets that differ only in palette order is the same (sorted), so a late answer for the old filters cannot land under the new key.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS. **Step 5: Commit** — `feat(catalogue): searching from the browser`

### Task 3: Card statuses and the list's order

**Files:** create `src/features/catalogue/cardStatus.ts` (+ test), `src/features/catalogue/placeList.ts` (+ test).

**Interfaces:**
- Consumes: `fitForPlace`, `fitAmount` (`#/domain`).
- Produces:
  - `cardStatusOf(plan, itemId, card): CardStatus` where `CardStatus = { status: FitStatus; corner: boolean; amountMm: number | null; side: 'width' | 'depth' | 'height' | null; bar: { fill: number; limitAt: number } | null }` (`bar.fill` = product width / (place maxWidth × 1.1), `limitAt` = 1 / 1.1, both 0-1; null without a width or a limit);
  - `statusText(status: CardStatus): string` (messages: "Fits · 22 cm to spare", "Snug · only 1 cm to spare", "Snug · check which side the corner is on", "The shop does not state the depth", "Does not fit · 4 cm too deep");
  - `placeList(pages: CatalogueCardView[][], statusOf): { groups: Array<{ status: FitStatus; cards }>; notFitting: CatalogueCardView[] }` — fits, snug, unknown in that order keeping the server's order inside each; cards the browser judges `no` from the first list go to `notFitting` (spec: "they head the does-not-fit list").
- [ ] **Step 1: Failing tests:** on the 4 × 3 m room of `fitRanking.test.ts`: width 3970 → `fits`, amount 30, `bar.limitAt` ≈ 0.909; 3990 → `snug`, "only 1 cm"; depth null → `unknown`, side `depth`; an L stand-in with a table in the notch → `snug` with `corner: true` and the corner text; `placeList` keeps server order within a group and moves a browser-`no` card to `notFitting`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS. **Step 5: Commit** — `feat(catalogue): what each card says about the place`

### Task 4: The panel in the editor (mockup B)

**Files:** `src/features/editor/state/` (a `catalogueFinder: { itemId: string } | null` with `openCatalogueFinder(itemId)` / `closeCatalogueFinder()` in `productsSlice.ts`, `types.ts`; closing when the item is deleted, in the same slice's `set` guard); `keyboard/shortcuts.ts` (`K`); `components/menu/ItemMenuItems.tsx` ("Find in catalogue"); `src/features/products/components/NoProduct.tsx` and `LinkedProduct.tsx` (the button; disabled with "Nothing of this kind in the catalogue yet" when `catalogueKindsFor(kind)` is empty); `components/PlanWorkspace.tsx` (mounts the lazy panel). Create in `src/features/catalogue/components/`: `CatalogueFinder.tsx` (composes; lazy), `PlaceSummary.tsx`, `SortTabs.tsx`, `ActiveFilterChips.tsx`, `FilterMenu.tsx`, `MarketSwitch.tsx`, `QuizNote.tsx`, `SignInInvite.tsx`, `FitGroup.tsx`, `ProductRow.tsx`, `RoomBar.tsx`, `StatusIcon.tsx`, `DeliveryNote.tsx`, `ResultsAnnouncer.tsx`; hooks `useCatalogueFinder.ts` (state of the panel), `useRovingFocus.ts`.

**Interfaces:**
- Consumes: Tasks 2-3; `placeLimits`, `catalogueKindsFor`, `useSignedInUser`, `useTasteProfile`.
- Produces: `errorMessageOf(reason: CatalogueUnavailable['reason']): string`, `canRetry(reason): boolean` (`src/features/catalogue/catalogueErrors.ts`); store `catalogueFinder`, `openCatalogueFinder(itemId: string): boolean` (false + notice `no-catalogue-kind` for a kind the catalogue lacks), `closeCatalogueFinder()`; `ProductRow` props `{ card; status: CardStatus; onHover(card | null); onChoose(card) }`.
- [ ] **Step 1: Failing tests:** store: `K` on a selected sofa opens the finder for it; `K` on a `generic` item sets notice `no-catalogue-kind`; deleting the item closes the finder. e2e `e2e/catalogue-panel.spec.ts` (signed in; `**/api/catalogue` and `**/api/catalogue/market` answered by the test with 4 cards: fits, snug, unknown, no): the panel lists "Fits · 3", "Snug · 1", "Size not stated · 1", the not-fitting card only after "Show what does not fit"; arrows move between rows, Esc closes and focus is back on the item's panel; a guest sees the invitation with a link to `/account?next=`; `/api/catalogue` answering `429 too-many` shows "Too many searches in a minute. Try again in a moment." with "Try again", and the retry lists the cards. Unit (`catalogueErrors.test.ts`): `errorMessageOf(reason)` gives a sentence for each of `signed-out`, `too-many`, `invalid`, `unavailable` and `canRetry` is true only for `too-many` and `unavailable`. Each row has its own "Choose" button; a tap on the row (not on the button) only marks it (`aria-current`).
- [ ] **Step 2:** FAIL. **Step 3:** implement as mockup B with A's chips; rows appear with a short stagger (`MOTION.fast`, 30 ms apart), skeleton rows while the first page loads, the list cross-fades on a filter change. Virtual list (`useVirtualizer`) when more than 60 rows. Rows animate in only for the first load of a result set, never when the virtual list mounts a row while scrolling: the decision is a pure function `shouldAnimateRows({ resultKey, playedKey, pageIndex }): boolean` (`src/features/catalogue/rowAnimation.ts`, owner, 2026-11-30) with a unit test — true for a new result set's first page; false for a following page of the same set (more loaded) and for a row mounted again (same set already played). Images: `aspect-ratio: 1`, a muted placeholder background, `loading="lazy"` and `decoding="async"` from the 7th row on, the first 6 eager.
- [ ] **Step 4:** PASS; `pnpm build`: `motion` and `@tanstack/react-virtual` are only in the finder's chunk. **Step 5: Commit** — `feat(catalogue): find in catalogue, a panel by the place`

### Task 5: The ghost, choosing, the flight and the move message

**Files:** store: `catalogueGhost: { itemId; size: ProductBox } | null`, `showCatalogueGhost(...)`, `chooseCatalogueProduct(itemId, card): Placement | null` in a new `state/catalogueSlice.ts` (and move Task 4's finder state there if it fits better); `canvas/GhostLayer.tsx` (non-listening; footprint outline + light fill; clashing walls, items, doors, windows outlined in the destructive colour); `canvas/PlanStage.tsx` (after `RoomsLayer`); create `src/features/editor/components/ActionToast.tsx` (message + "Undo", `role="status"`, 6 s); `src/features/catalogue/components/ChoiceFlight.tsx` (Motion overlay from the card's rect to `mmToPx(placement.centre)`).

**Interfaces:**
- Consumes: `ghostOf`, `placementFor`, `addProduct`, `setItemSizeFromProduct`, `moveItem`, `beginHistoryGroup`/`endHistoryGroup`, `mmToPx`.
- Produces: `flightTarget(input: { point: Point; stageTransform: { m: number[] }; canvasRect: { left: number; top: number } }): Point` (`src/features/catalogue/flightTarget.ts`, pure: the plan point through the stage's absolute transform, mm→px via the viewport, plus the canvas's place on the page); `chooseCatalogueProduct(...)` returns `{ placement: Placement; historyStep: number } | null`, and `undoCatalogueChoice(historyStep)` undoes only when the last history step is that one; `chooseCatalogueProduct` adds the product (name, `url` = the shop's own address, `store` = the shop's name, price, currency, image, sizes), links it, turns `sizeFromProduct` on and moves the item to `placementFor(...).centre` when `moved > 0` — one undo step; sets `toast: { text, undo: true }` when moved ("Moved 12 cm away from the door").
- [ ] **Step 1: Failing tests:** store: choose on the sofa of `placement.test.ts` with a door → item at x 1950, width 2400, product linked, `sizeFromProduct` true, toast "Moved 5 cm away from the door"; one `undo()` → the plan equals the plan before (deep equal); a locked item → returns null, notice `locked`, plan unchanged; hover, keyboard focus and a first tap set `catalogueGhost`, leaving clears it; the toast goes away on any later change to the plan; **the toast's Undo after another change does nothing**: choose a product, move another item, press the toast's Undo (call its handler) → the second move is not undone and the choice stays (the toast is gone already; its handler checks that the last history step is the choice's, by a history step id the store returns from `chooseCatalogueProduct`). Unit `flightTarget.test.ts`: `flightTarget({ point, stageTransform, canvasRect })` gives the screen point for a plan point with scale 2 and offset (−300, 120) and the canvas at (64, 48) on the page. e2e (continue `catalogue-panel.spec.ts`): hovering a row shows the ghost (`data-testid="catalogue-ghost"` on an overlay label for tests), choosing shows the product in the item's block, the toast's Undo removes it; **touch** (`test.use({ hasTouch: true })`, a tablet viewport 1024 × 768): a tap on a row shows the ghost and does not choose, a tap on another row moves the ghost, a tap on "Choose" chooses.
- [ ] **Step 2:** FAIL. **Step 3:** implement; the flight and the outline's change of size are skipped under reduced motion.
- [ ] **Step 4:** PASS. **Step 5: Commit** — `feat(c4): the ghost on the plan, choosing a product, and where it went`

### Task 6: The page `/catalog` (mockup C)

**Files:** `src/routes/catalog.tsx` (`validateSearch` with `catalogSearchSchema`); create in `src/features/catalogue/`: `catalogSearch.ts` (+ test), `placeOnPlan.ts` (+ test: the hand-off through `sessionStorage`), `useCatalogPage.ts`; components `CatalogScreen.tsx` (composes), `KindTiles.tsx`, `CatalogFilters.tsx`, `CatalogGrid.tsx` (virtual), `ProductCard.tsx`, `SizeBadge.tsx`, `ChooseProjectDialog.tsx`; editor side: `src/features/projects/ProjectEditor.tsx` (or its hook) reads the hand-off once and calls a store action `placeCatalogueProduct(card)` (an item of `card.kind` from `CATALOGUE` at the product's size where it can be seen, product linked, one undo step); a link "Catalogue" in the header next to "Projects".

**Interfaces:**
- Produces: `catalogSearchSchema` (Zod; `kind` one of `CATALOGUE_KINDS` else `'sofa'`, `sort`, `minPrice`, `maxPrice`, `palette[]`, `material[]`, `inStock`; every bad value falls back to its default, never throws); `handOffProduct(card)`, `takeHandedOffProduct(): CatalogueCardView | null` (one key `moveinly:place-product`, read once, ignored after 10 minutes).
- [ ] **Step 1: Failing tests:** `catalogSearch.test.ts`: `{ sort: 'nope', kind: 'sofa bed', minPrice: -5 }` → defaults; `{ kind: 'bed', palette: ['light', 'pink'] }` → `{ kind: 'bed', palette: ['light'] }`; `placeOnPlan.test.ts`: taken once, null the second time and after 10 minutes. Store: `placeCatalogueProduct` adds an item of the kind with the product's size and links it, one undo step. e2e `e2e/catalog-page.spec.ts`: kind tiles switch the list; filters live in the URL (reload keeps them); "Put on a plan" → choose a project → the editor shows the new item with its product.
- [ ] **Step 2:** FAIL. **Step 3:** implement as mockup C. **Step 4:** PASS. **Step 5: Commit** — `feat(catalogue): the catalogue page, and putting a product on a plan`

### Task 7: The quiz note, the partner mark in e2e, docs

**Files:** the images of `ProductCard` like `ProductRow` (aspect ratio 1, placeholder, first 6 eager, then lazy and `decoding="async"`); `QuizNote` links to `/style?next=<here>`; after the quiz the finder or the page shows "By taste" (the default with a profile); e2e: a product with a Bonami link shows "Partner link" in the item's block and the shopping list (part 1's deferred check); `CLAUDE.md` (the catalogue's interface), `docs/plans/2026-11-24-phase-3b-roadmap.md` (B8/C4 done), `docs/PLAN.md` if a decision was made on the way.
- [ ] **Measure once** (Chromium, production build `pnpm build && pnpm start`, warm cache, `/api/catalogue` answered by the real dev database or a recorded answer): open the panel → first cards on screen under 300 ms (Performance API marks `catalogue:open` and `catalogue:first-cards`); CLS under 0.1 on the panel and on `/catalog` while images load (`PerformanceObserver` for `layout-shift`). Write the numbers in the final report and the roadmap's status.
- [ ] **Step 1: Failing e2e:** without a profile "By taste" is disabled and the note links to `/style?next=…`; with one (route answering `/api/taste` with a profile) the default sort is "By taste"; the partner mark.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e --project=chromium` pass. **Step 5: Commit** — `feat(catalogue): the quiz's note and the partner mark, docs`
