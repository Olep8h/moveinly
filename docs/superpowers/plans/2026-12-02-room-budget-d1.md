# Room budget (D, variant A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a selected room shows what its furniture costs (chosen, bought, to buy), and "Furnish within a budget" proposes one catalogue product for every empty stand-in in it, all fitting their places and the sum, with swap and "Apply all" as one undo step.

**Architecture:**
- Pure domain modules (`src/domain/plan/`): which items are in a room, what the room already costs, the set chosen under a budget (a small knapsack, one candidate per place), and a joint check that stands the set on a copy of the plan.
- The browser fetches candidates over the existing `POST /api/catalogue` (two sorts per place), judges places with `fitForPlace` on `planAround`, and runs the knapsack locally; the budget slider never touches the network.
- The editor store gets a `roomBudget` slice (open panel, the set's ghosts, `applyRoomProposal` as one history step). The panel opens at the right edge like "Find in catalogue", in its own lazily loaded chunk.

**Tech Stack:** TanStack Start / Query, React, Zustand, Tailwind v4 + shadcn/ui, Paraglide, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-room-budget-d1-design.md` (Russian; its section numbers are used below). Mockup: `docs/mockups/2026-12-01-room-budget/mockups.html`, **variant A** (owner's choice, spec question 7).
Owner's decision of 2026-12-01: variant A, in the layout of the right panel (variant C of `docs/mockups/2026-12-01-right-panel/recommendation.md`): the selected room, its card on the right with the budget; built after the panel's slice 1 (done: icon row and "More" in `PanelFrame`).
Also read: `docs/DESIGN.md`, `docs/superpowers/specs/2026-11-30-catalogue-ui-design.md` (the finder this copies), CLAUDE.md sections "Catalogue interface" and "Products for a place".

## Owner's answers (2026-12-02)

O1-O7 and O10-O12: as recommended below. **O8 and O9 changed:**
- **O9 → the budget is in the plan document:** `room.budget` (an amount in minor units plus its currency), in schema version 7, the same unreleased version that carries a product's look in 3D (`feat/3d-product-colour`). No `localStorage`.
- **O8 → while a room has no budget, its card shows one line, "Set a budget"**; with a budget, the block (budget, chosen, bought, to buy, "Furnish within a budget").
- Code and tests go to `dev`; schema 7 and D1 are deployed together as one package, only after the owner has looked at D1 on a dev build.

The table as it was put to the owner:

| # | Question | Recommendation the plan builds on | Task |
|---|---|---|---|
| O1 | (spec 1) The budget is for what is not chosen yet, or for the whole room? | Not chosen yet; the footer shows "Whole room with what is chosen" as a second sum | 3, 9 |
| O2 | (spec 2) Default weights by kind | 3 / 2 / 1, table in Task 3; no visible priorities | 3 |
| O3 | (spec 2) "Size not stated" products in the set by default? | No; a switch "Include sizes not stated" in the list's heading (mockup A) | 4, 9 |
| O4 | (spec 4) Send the taste number `score` (0-1, two decimals) with each card? | Yes (Task 5). If no: value is `matchesStyle ? 1 : 0.5` | 5 |
| O5 | (spec 5) Entry points | Button in the room card's budget block, `K` with a room selected, item in the room's context menu | 6, 7 |
| O6 | (spec 6) Currency | The market's (`marketCurrency`: CZK for `cz`, EUR for `sk`); chosen products in another currency are a separate line, never added | 2, 9 |
| O7 | Not in the spec: which items are in a room | Centre inside the inner contour; else centre inside the outline with walls (`roomOuterOutline`); overlapping rooms: the last drawn (as `findRoomAt`); an item standing on another belongs to the room of the bottom of its stack | 1 |
| O8 | Not in the spec: the room card always shows what the room costs, even with no proposal open | Yes: a "Budget" block under the area (chosen, bought, to buy; counts without product / price) | 7 |
| O9 | Spec 5A says the budget amount goes to `localStorage` "per project and room"; the editor store does not know the project id | Key by room id only (`moveinly:room-budget:<roomId>`; room ids are random and unique) | 8 |
| O10 | Spec 4: "a few rounds" of the joint check | 3 rounds; a place still crowded after them gets no product and the row says why | 4 |
| O11 | Rate limit (60 searches a minute): a room with many places | At most 12 places get candidates (largest weight first); the rest show "Too many places: furnish these later" | 8 |
| O12 | Budget above which the 100 Kč step makes the knapsack slow | The step grows so that the budget is at most 2 000 steps (`stepFor`) | 3 |

## Global Constraints

- **Git:** first `feat/3d-product-colour` (schema 7) is merged into `dev`; then branch `feat/room-budget` from `dev`; Conventional Commits, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Merge to `dev` only after the whole e2e suite passes (owner's rule).
- **No new dependencies.** One schema change (O9): `Room.budget?: { amount: number; currency: string }` in **schema version 7** (not a new version: 7 is not released yet). `amount` is an integer in minor units, `1 <= amount <= MAX_PRICE`; `currency` is three capital letters (as `Product.currency`). The proposal itself (pins, left-out places, the slider) is never stored.
- **Money:** integer minor units everywhere (`price` of a card, `Product.price`); the knapsack step is **100 Kč = 10 000 haléřů** and **4 EUR = 400 cents** (spec 4); prices are rounded **up** to a step, so the set never goes over the budget.
- **Place rules:** a product with status `no` is never offered (spec 2A); `unknown` only with the switch (O3); statuses come from `fitForPlace` on `planAround`, as `placeJudge` does.
- **A stand-in that is a place:** in the room (Task 1), no `productId`, `catalogueKindsFor(kind)` not empty, not `locked`. A locked one is a row "Locked"; one with a product is "already chosen" (with "Bought" when `bought`); one whose kind has no catalogue is "Not in the catalogue".
- **Apply:** one action, one history step, all or nothing; afterwards the toast "N products added to <room> · Undo" acting only while that step is last (as `undoCatalogueChoice`).
- **Messages:** every key in `messages/en.json` and `messages/cs.json` (a unit test checks).
- **Components:** one per file; state, effects and requests in `use*.ts` hooks; pure helpers with tests; no file past ~250 lines.
- **Domain:** `src/domain` stays free of React, Zustand, app code (ESLint rule); everything new is exported from `#/domain`.
- **Motion:** only `transform` / `opacity`, tokens from `src/features/catalogue/motion.ts`; nothing moves under reduced motion.
- **Signed out:** the panel shows the finder's `SignInInvite` (projects need an account anyway).

## Review Focus

1. **A room with no places** (all chosen, or only plants and kitchen units): the panel opens, says "Nothing to furnish here", shows the chosen lines and their sum; "Apply all" is absent. Test in Task 9 (`roomProposalView`).
2. **The plan changes while the panel is open** (an item deleted or moved, a product chosen elsewhere, undo): places and statuses are worked out again from the current plan; a pick for an item that is gone is dropped; the room deleted closes the panel. Tests in Task 6 (store) and Task 9.
3. **The catalogue answers with nothing, an error, or 429** for some places: those rows say "No product fits this place" or show the error with "Try again"; the knapsack runs over the others and is not blocked. Test in Task 8.
4. **Budget input edge cases:** empty, 0, letters, "50 000", "50.000", a value over `MAX_PRICE`: `parsePrice` reads it, anything unreadable keeps the last budget and the field shows it again. Test in Task 9.
5. **A pin that no longer fits** after another pin or a plan edit: the pin is kept but the row says "No longer fits" and "Apply all" is disabled until it is swapped or released. Test in Task 4.
6. **A stored budget in another currency than the market's** (the account's market changed from `cz` to `sk`): the card shows the budget in its own currency; the panel opens with the budget field empty and the note "Your budget is in CZK; this catalogue is in EUR", and nothing is converted. Test in Task 9.
7. **The budget on a locked room, on undo and in an older file:** setting or clearing it is allowed on a locked room (like its name), is one undo step, and a version 6 file opens with no budget. Test in Task 0.

---

### Task 0: The budget in the plan (schema 7)

**Files:**
- Modify: `src/domain/plan/schema.ts` (the room's `budget`), its migration test for 6 → 7 (a room keeps no budget), `src/domain/plan/locks.ts` test (budget is not held by a lock), `src/features/editor/state/roomsSlice.ts` (or the slice that owns `renameRoom`) and its types, `src/domain/index.ts`
- Test: `src/domain/plan/schema.test.ts`, `src/features/editor/state/editorStore.rooms.test.ts` (or the existing rooms test file)

**Interfaces:**
- Produces:
```ts
export interface RoomBudget { amount: number; currency: string }   // Room.budget?: RoomBudget
setRoomBudget: (roomId: string, budget: RoomBudget | null) => boolean   // null clears; false for an unknown room
```

- [ ] **Step 1: Failing tests:** `parsePlan` accepts a v7 room with `{ amount: 3000000, currency: 'CZK' }` and refuses `amount` 0, a fraction, over `MAX_PRICE`, and `currency` `'czk'`; a v6 plan migrates with no budget; `setRoomBudget` is one undo step, works on a locked room (no `locked` notice), clears with `null`, returns false for an unknown id.
- [ ] **Step 2: Run** `pnpm test src/domain/plan src/features/editor/state` — FAIL.
- [ ] **Step 3: Implement.** Optional field, no new schema version; `violatesLocks` must not see it (as the name).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(domain): a room's budget in plan schema 7`.

### Task 1: Which items are in a room

**Files:**
- Create: `src/domain/plan/roomItems.ts`, `src/domain/plan/roomItems.test.ts`
- Modify: `src/domain/index.ts` (export)

**Interfaces:**
- Produces: `roomOfItem(plan: PlanDocument, itemId: string): string | null` (room id) and `itemsInRoom(plan: PlanDocument, roomId: string): Item[]` (plan order).

- [ ] **Step 1: Write the failing tests** (`describe('itemsInRoom')`), on two rooms 4000 × 3000 sharing a wall (`wallThickness` 100) and a balcony beside the second:
  - an item whose centre is inside room A is in A only, even when its footprint crosses the shared wall;
  - an item whose centre is in the shared wall band (between the inner contours) is in the room whose `roomOuterOutline` holds the centre, the last drawn when both do;
  - an item on the balcony is in the balcony, never in the room beside it;
  - a lamp with `standsOn` a table is in the table's room even when the lamp's own centre is over the wall band of the other room; a chain of two riders follows the bottom;
  - an item outside every room: `roomOfItem` is null and it is in no `itemsInRoom`;
  - an unknown room id gives `[]`; every item is in at most one room (loop over `apartment.fixture.ts`).
- [ ] **Step 2: Run** `pnpm test src/domain/plan/roomItems.test.ts` — FAIL (module missing).
- [ ] **Step 3: Implement** with `polygonContainsPoint` over `room.points`, then `roomOuterOutline(room, plan.wallThickness)`, rooms walked from the last to the first; a rider is resolved through `standsOn` to the bottom of its stack (guard against a cycle with a visited set).
- [ ] **Step 4: Run** the test — PASS; `pnpm lint`.
- [ ] **Step 5: Commit** `feat(domain): which items are in a room`.

### Task 2: What a room already costs

**Files:**
- Create: `src/domain/plan/roomSpending.ts`, `src/domain/plan/roomSpending.test.ts`
- Modify: `src/domain/index.ts`

**Interfaces:**
- Consumes: `itemsInRoom` (Task 1).
- Produces:
```ts
export interface RoomSpending {
  /** One line per currency, sorted by code (as `budgetOf`); every item with a priced product counts once. */
  totals: Array<{ currency: string; chosen: number; bought: number; toBuy: number }>
  /** Items in the room with no product. */
  withoutProduct: string[]
  /** Items whose product has no price or no currency. */
  withoutPrice: string[]
}
export function roomSpending(plan: PlanDocument, roomId: string): RoomSpending
```

- [ ] **Step 1: Write the failing tests:** two chairs sharing one product of 1 990,00 Kč count 2 × 199000 (as `shoppingList` quantity); a bought sofa adds to `chosen` and `bought`, `toBuy = chosen - bought`; a CZK and a EUR product give two lines, never one sum; a product without price lands in `withoutPrice`, not in totals; a product linked to an item in another room does not count here; an unknown room gives empty totals and lists.
- [ ] **Step 2: Run** `pnpm test src/domain/plan/roomSpending.test.ts` — FAIL.
- [ ] **Step 3: Implement** over `itemsInRoom` and `plan.products` by id.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(domain): what a room already costs`.

### Task 3: The set under a budget (knapsack)

**Files:**
- Create: `src/domain/plan/roomBudget.ts`, `src/domain/plan/roomBudget.test.ts`
- Modify: `src/domain/index.ts`

**Interfaces:**
- Consumes: `itemsInRoom` (Task 1), `catalogueKindsFor`, `FitStatus`.
- Produces:
```ts
export type PlaceRole = 'place' | 'chosen' | 'not-in-catalogue' | 'locked'
export interface RoomPlace { itemId: string; kind: string; role: PlaceRole; weight: 1 | 2 | 3 }
export function roomPlaces(plan: PlanDocument, roomId: string): RoomPlace[]   // weight desc, then footprint area desc, then id
export function kindWeight(kind: string): 1 | 2 | 3
export interface SetCandidate { id: string; price: number; score: number | null; status: 'fits' | 'snug' | 'unknown' }
export interface SetGroup { placeId: string; weight: 1 | 2 | 3; candidates: SetCandidate[]; pinned?: string }
export interface ChosenSet {
  picks: Record<string, string>   // placeId -> candidate id; empty when infeasible
  total: number                   // sum of real prices of the picks
  feasible: boolean
  /** Least budget that is feasible: sum over groups of the cheapest candidate rounded up to a step. */
  minimum: number
}
export function stepFor(currency: 'CZK' | 'EUR', budget: number): number
export function chooseSet(groups: SetGroup[], budget: number, step: number): ChosenSet
export function placesToLeaveOut(groups: SetGroup[], budget: number, step: number): string[]
```
- Weights (O2): 3 `sofa sofa_bed sofa_corner sofa_u bed bed_single wardrobe table table_round desk sideboard dresser`; 2 `armchair bookshelf shelf tv_stand coffee_table chair office_chair bar_stool bench shoe_cabinet bathroom_cabinet nightstand`; 1 `floor_lamp table_lamp pendant_lamp ceiling_lamp rug mirror pouf` and anything else.
- Value of a candidate (spec 2A): `round(1000 × weight × (score ?? 0.5) × factor)`, `factor` fits 1, snug 0.9, unknown 0.8. Without a profile every score is null, so the set is the cheapest "fits", then "snug" (spec 2, last paragraph).

- [ ] **Step 1: Write the failing tests:**
  - `roomPlaces`: roles for an empty sofa (`place`), a sofa with a product (`chosen`), a locked chair (`locked`), a `kitchen_base` (`not-in-catalogue`); order by weight.
  - `stepFor('CZK', 50_000_00)` is `10_000`; `stepFor('EUR', 2_000_00)` is `400`; `stepFor('CZK', 1_000_000_00)` is `50_000` (2 000 steps at most, O12).
  - `chooseSet` table 1 (three groups, budget 30 000 Kč): the set with the highest total value within the budget, ties by the lower sum of real prices, then by candidate id; `total ≤ budget` always.
  - Rounding: two groups of one candidate of 150,50 Kč each and a budget of 300 Kč with step 100 Kč are infeasible (costs round up to 200 each); `minimum` is `40_000`, and `chooseSet` at that budget is feasible.
  - A pinned group uses only its pin; a pin over the budget makes `feasible` false and `minimum` counts the pin.
  - Infeasible: `picks` empty, `minimum` as defined; `placesToLeaveOut` returns the lightest places (weight asc, then dearest cheapest-candidate first) until the rest is feasible, never a pinned place.
  - A group with no candidates is skipped (not in `picks`) and does not make the set infeasible.
  - Determinism: the same input in shuffled candidate order gives the same `picks`.
  - Size: 12 groups × 48 candidates × 2 000 steps finishes under 50 ms in Vitest (`performance.now`).
- [ ] **Step 2: Run** `pnpm test src/domain/plan/roomBudget.test.ts` — FAIL.
- [ ] **Step 3: Implement.** Group knapsack over cost units `ceil(price / step)`, capacity `floor(budget / step)`: one array of best `(value, cost)` per capacity, rolled group by group, with a back-pointer table `Int32Array(groups × (capacity+1))` to read the picks; candidates sorted by id first for the ties.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(domain): choose a room's set within a budget`.

### Task 4: The joint check and the proposal

**Files:**
- Create: `src/domain/plan/roomProposal.ts`, `src/domain/plan/roomProposal.test.ts`
- Modify: `src/domain/index.ts`

**Interfaces:**
- Consumes: `chooseSet`, `SetGroup` (Task 3); `placementFor`, `fitForPlace`, `productItem(item, size, centre, shape)` (`productPlace.ts`), `ProductBox`; export the private `shapeFor` from `placement.ts` so the copy gets the shape `placementFor` judged.
- Produces:
```ts
export interface ProposalCandidate extends SetCandidate { box: ProductBox }   // box: card sides, stand-in's own for a side not stated
export interface ProposalPlace { itemId: string; weight: 1 | 2 | 3; candidates: ProposalCandidate[]; pinned?: string }
export interface RoomProposal extends ChosenSet {
  /** Places whose every candidate was crowded out by the rest of the set (O10). */
  crowded: string[]
  /** Pinned places whose pin no longer fits next to the others (Review Focus 5). */
  pinBlocked: string[]
}
export const JOINT_ROUNDS = 3
export function proposeRoomSet(plan: PlanDocument, places: ProposalPlace[], budget: number, step: number): RoomProposal
export interface Alternative { candidate: ProposalCandidate; delta: number; within: boolean; current: boolean }
export function alternativesFor(proposal: RoomProposal, place: ProposalPlace, budget: number): Alternative[]
```

- [ ] **Step 1: Write the failing tests** (a room 4000 × 3000 with a sofa stand-in against a wall and a coffee table 400 mm in front of it):
  - each candidate alone fits; the chosen deep sofa (1 100 mm) leaves no room for the chosen coffee table: `proposeRoomSet` takes the table's next candidate, and the result stands together (checked by placing both on a copy with `placementFor`);
  - when no table candidate stands beside the sofa within `JOINT_ROUNDS`, the table is in `crowded` and not in `picks`;
  - a pinned sofa is never replaced; when it blocks the table's only candidate, the table is `crowded`; a pin that does not stand next to a pin placed earlier is in `pinBlocked` and `feasible` is false;
  - the order of standing is `places` order (weight first, from Task 3);
  - `alternativesFor`: every candidate of the place, the current one flagged; `delta = price - currentPrice`; `within` when `total - currentPrice + price ≤ budget`; order: within first, then value desc, then price, then id.
- [ ] **Step 2: Run** `pnpm test src/domain/plan/roomProposal.test.ts` — FAIL.
- [ ] **Step 3: Implement:** round loop: `chooseSet`; stand picks on a copy in order (`placementFor(copy, itemId, box)`, then replace the item by `productItem(item, box, centre, shapeFor(item, box))`); a pick that gets `null` or `fitForPlace(copy, …).status === 'no'` is removed from its group for the next round (a pin is not removed: it goes to `pinBlocked`).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(domain): stand a room's set together`.

### Task 5: The taste number on a card (O4)

**Files:**
- Modify: `src/server/catalogue/api.ts` (`cardOf` keeps `score`, rounded), `src/server/catalogue/api.test.ts`, `src/features/catalogue/remote.ts` (`CatalogueCardView`, `cardSchema`), `src/features/catalogue/remote.test.ts`

**Interfaces:**
- Produces: `CatalogueCardView.score: number | null` — `Math.round(score * 100) / 100`, null without a profile.

- [ ] **Step 1: Failing tests:** the API's answer for a profile with score 0.8371 carries `score: 0.84`; without a profile `null`; `cardSchema` parses a card without `score` as `null` and refuses `1.5`.
- [ ] **Step 2: Run** `pnpm test src/server/catalogue/api.test.ts src/features/catalogue/remote.test.ts` — FAIL.
- [ ] **Step 3: Implement**; `cardSchema` gets `score: z.number().min(0).max(1).nullable().default(null)`.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(catalogue): send the taste number with a card`.

### Task 6: The editor store: open panel, set ghosts, apply all

**Files:**
- Create: `src/features/editor/state/roomBudgetSlice.ts`, `src/features/editor/state/types/roomBudget.ts`, `src/features/editor/state/editorStore.roomBudget.test.ts`, `src/features/editor/state/catalogueChoice.ts` (shared step)
- Modify: `src/features/editor/state/catalogueSlice.ts` (use the shared step), `types/catalogue.ts` (`EditorToast` kind), `types/index.ts`, `editorStore.ts` (assemble; close when the room goes, like `withFinderOf`), `src/features/editor/hooks/useEditorToast.ts` (text of the new kind), `src/features/editor/canvas/PlanStage.tsx` and `GhostLayer.tsx` (a list of ghosts)

**Interfaces:**
- Consumes: `CatalogueGhost`, `ProductInput`, `itemsInRoom`.
- Produces:
```ts
export interface RoomBudgetSlice {
  roomBudget: { roomId: string } | null
  openRoomBudget: (roomId: string) => boolean   // false for an unknown room; closes "Find in catalogue"
  closeRoomBudget: () => void
  /** The whole set drawn faintly; `catalogueGhost` stays the one under the pointer. */
  proposalGhosts: CatalogueGhost[]
  showProposalGhosts: (ghosts: CatalogueGhost[]) => void
  applyRoomProposal: (roomId: string, choices: Array<{ itemId: string; product: ProductInput }>) =>
    | { kind: 'applied'; historyStep: number; count: number }
    | { kind: 'refused'; itemIds: string[]; reason: 'locked' | 'gone' | 'products-full' }
}
// catalogueChoice.ts — the body of chooseCatalogueProduct between begin/endHistoryGroup:
export function standProduct(get: GetState, itemId: string, product: ProductInput): boolean
// EditorToast gains: { kind: 'room-set'; count: number; room: string }
```

- [ ] **Step 1: Failing tests:** apply of three choices is one history step (`undo` once restores the plan exactly) and sets the toast `room-set` with `count: 3`; a locked item in the choices → `refused` with that id, plan unchanged, history unchanged; an item not in the room → `refused`, `gone`; `MAX_PRODUCTS - 1` products and two choices → `refused`, `products-full`, nothing changed; deleting the room closes the panel and clears `proposalGhosts`; `openRoomBudget` closes `catalogueFinder`; `undoCatalogueChoice(step)` undoes a room set while it is last; existing `editorStore.catalogue.test.ts` still passes.
- [ ] **Step 2: Run** `pnpm test src/features/editor/state` — FAIL.
- [ ] **Step 3: Implement.** Check every choice before the history group (lock, presence, product count); stand them in the given order (the panel passes the proposal's order) through `standProduct`; on a `false` mid-way end the group and `undo()` (as `placeCatalogueProduct`). Toast text `editor_toast_room_set` ("{count} products added to {room}"). `GhostLayer` takes `tone: 'set' | 'active'` (the set at lower opacity, no labels).
- [ ] **Step 4: Run** `pnpm test src/features/editor` — PASS.
- [ ] **Step 5: Commit** `feat(editor): apply a room's set as one step`.

### Task 7: The room card's budget block and the entry points

**Files:**
- Create: `src/features/editor/components/selection/RoomBudget.tsx`, `src/features/editor/components/selection/roomBudgetText.ts` + `.test.ts`, `src/features/editor/components/selection/useRoomBudgetSummary.ts`
- Modify: `RoomProperties.tsx` (block under the area), `src/features/editor/keyboard/shortcuts.ts` + its test (`K` with a room), `src/features/editor/components/menu/RoomMenuItems.tsx` (always shows "Furnish within a budget", merge items below a separator), `src/features/editor/components/ShortcutsDialog.tsx` (the `?` list), `messages/en.json`, `messages/cs.json`

**Interfaces:**
- Consumes: `roomSpending` (Task 2), `roomPlaces` (Task 3), `openRoomBudget` (Task 6), `Room.budget` (Task 0), `formatPrice`.
- Produces: `roomBudgetLines(spending: RoomSpending, places: RoomPlace[], locale: string): { sums: string[]; notes: string[]; placeCount: number }`.

- [ ] **Step 1: Failing tests** (`roomBudgetText.test.ts`): a room without `budget` → only the line "Set a budget" (no sums, O8 as answered); with a budget → "Budget 30 000 Kč" first, then: one currency → "Chosen 24 980 Kč · bought 6 490 Kč · to buy 18 490 Kč" (en; cs with Czech words); two currencies → two lines; notes "3 without a product", "1 product without a price"; nothing at all → no sums, `placeCount` 0. Shortcut test: `K` with a room selected calls `openRoomBudget`, with an item still `openCatalogueFinder`.
- [ ] **Step 2: Run** `pnpm test roomBudgetText shortcuts` — FAIL.
- [ ] **Step 3: Implement.** Without a budget: one button "Set a budget" (opens the panel with the budget field focused; `data-room-budget-trigger`). With one: block markup: heading "Budget" (`h3`), the budget, the lines, the button "Furnish within a budget" with the key hint `K` (`aria-keyshortcuts="K"`), disabled with the reason as its description when `placeCount` is 0 ("Every place here has a product"). The button gets `data-room-budget-trigger` so closing the panel can focus it.
- [ ] **Step 4: Run** — PASS; `pnpm lint`.
- [ ] **Step 5: Commit** `feat(editor): a room's budget in its card`.

### Task 8: Candidates for the places

**Files:**
- Create: `src/features/roomBudget/roomCandidates.ts` + `.test.ts`, `src/features/roomBudget/useRoomCandidates.ts`

**Interfaces:**
- Consumes: `searchBody`, `searchCatalogue`, `catalogueQueryKey` (catalogue), `placeLimits`, `planAround`, `fitForPlace`, `reachFor`, `ghostSizeOf`, `productInputOf`, `RoomPlace`, `ProposalPlace`.
- Produces:
```ts
export const MAX_PLACES = 12   // O11
/** Per place: sort `taste` and sort `price-asc` (only `price-asc` without a profile), both with `place` and `maxPrice`; the server's default page of 24. */
export function candidateRequests(places: RoomPlace[], limits: Map<string, PlaceLimits>, budget: number, market: CatalogueMarket, hasProfile: boolean): Array<{ itemId: string; body: CatalogueSearchBody }>
/** Merged, deduplicated by id, judged on `planAround`; status `no` dropped; `unknown` dropped unless `withUnknown`. */
export function proposalPlaceOf(plan: PlanDocument, place: RoomPlace, cards: CatalogueCardView[], withUnknown: boolean, pinned?: string): ProposalPlace
export function useRoomCandidates(roomId: string, budget: number | null): {
  places: ProposalPlace[]; cards: Map<string, CatalogueCardView>; failed: string[]; tooMany: string[]; isLoading: boolean; retry: () => void
}
```
- `maxPrice` on a request is the budget **only for the first fetch**; moving the slider down does not refetch, moving it above the fetched ceiling refetches (keys by place and ceiling rounded up to the next 10 000 Kč / 400 EUR, so small moves stay cached).

- [ ] **Step 1: Failing tests:** 13 places → requests for 12 and `tooMany` names the lightest; bodies carry `kinds` from `catalogueKindsFor`, `place`, `maxPrice`; without a profile one body per place; `proposalPlaceOf` drops `no`, keeps `unknown` only with the switch, dedupes a card present in both sorts, and gives the stand-in's own side in `box` for a side not stated.
- [ ] **Step 2: Run** `pnpm test src/features/roomBudget` — FAIL.
- [ ] **Step 3: Implement.** `useQueries` with the catalogue's query options (concurrency comes from the browser; a failed place lands in `failed` and does not block the others, Review Focus 3); statuses worked out place by place with a yield (`await new Promise(requestAnimationFrame)`) between places; recomputed when the plan version changes (`useSettledPlan`).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(room-budget): candidates for a room's places`.

### Task 9: The panel (variant A)

**Files:**
- Create in `src/features/roomBudget/`: `roomProposalView.ts` + `.test.ts` (pure: rows, meter, notes), `useRoomBudget.ts` (state: budget, pins, left-out places, the proposal), `panelModule.ts` (lazy chunk, as `finderModule.ts`), `components/RoomBudgetPanel.tsx` (composes), `BudgetField.tsx` (number + range), `BudgetMeter.tsx`, `ProposalRow.tsx`, `Alternatives.tsx`, `FixedRows.tsx` (chosen, bought, locked, not in catalogue), `BudgetNote.tsx` (too small / over budget), `ProposalFooter.tsx`
- Create: `src/features/editor/components/RoomBudgetSlot.tsx`; Modify: `PlanWorkspace.tsx` (mount beside `CatalogueFinderSlot`), `messages/en.json`, `messages/cs.json`

**Interfaces:**
- Consumes: Tasks 2-8; `QuizNote`, `SignInInvite`, `StatusIcon`, `StyleMark`, `ProductPhoto`, `CatalogueMotion` from `src/features/catalogue/components`.
- Budget value: the field reads and writes `room.budget` through `setRoomBudget` (Task 0) when the person leaves the field or stops the slider (one undo step per change, not one per slider step: `beginHistoryGroup` / `endHistoryGroup` around a drag of the range).
- Produces: `RoomBudgetPanel(props: { roomId: string; onClose: () => void })`; `roomProposalView(input): RoomProposalView` with `rows`, `meter: { spent: number; budget: number; over: number | null; left: number | null }`, `note: { kind: 'too-small'; minimum: number; leaveOut: string[] } | { kind: 'over'; by: number } | null`, `wholeRoom: Array<{ currency: string; total: number }>`, `canApply: boolean`.

Layout and copy follow mockup A: header "Furnish within a budget" with Close; chips: room name · area, "By your taste" (or the quiz note), the market's shops; label "Budget for what is not chosen yet" (O1), number field and range; meter "21 640 Kč of 30 000 Kč · 8 360 Kč left" / "Over by …"; list heading "Proposed · N items" with "Include sizes not stated" (O3); one row per place (photo, "Sofa · place 220 × 95 cm", product name, status, style mark, "Your pick", shop, price, Swap, include checkbox, "Let us choose" on a pin); section "Not in the proposal" (chosen with "Bought", "Locked", "Not in the catalogue"); footer "Whole room with what is chosen", "Apply all (N)", Cancel, "One step to undo". Notes: "The budget is too small for this room. The cheapest set that fits these places costs X." with "Raise to X" and "Leave out A and B"; "Your pick takes the set over the budget by X. Nothing else changed." with "Rebalance the rest" and "Raise budget to X" (spec 3C: nothing is recomputed without that click).

- [ ] **Step 1: Failing tests** (`roomProposalView.test.ts`): no places → `rows` empty, `canApply` false, the fixed rows present (Review Focus 1); infeasible → `note.kind 'too-small'` with `minimum` and `leaveOut` names; a pin over the budget → `'over'` with `by`, other picks unchanged, `canApply` false; a `pinBlocked` place → its row says "No longer fits", `canApply` false (Review Focus 5); `wholeRoom` adds the proposal to chosen in the market currency and keeps another currency as its own line (O6); budget text "50 000", "50.000", "" and "abc" through `parsePrice` (Review Focus 4: unreadable keeps the last value); a pick whose item left the plan is dropped (Review Focus 2).
- [ ] **Step 2: Run** `pnpm test src/features/roomBudget` — FAIL.
- [ ] **Step 3: Implement** the view module, the hook, then the components.
  Accessibility (part of done): the panel is `section role="dialog" aria-modal="false" aria-labelledby`; Escape closes an open Alternatives first, else the panel, and the focus goes to the room card's `data-room-budget-trigger` (or the plan when the card is gone); the meter is `role="meter"` with `aria-valuetext` ("21 640 Kč of 30 000 Kč"); one polite live region says the new total and how many items changed after a budget change (debounced 500 ms, not on every slider step); Swap is a button with `aria-expanded` and `aria-controls`; Alternatives is `role="group"` labelled "Alternatives for <place>", each "Use" button names the product and the price change; the include checkbox is labelled "Include <place>"; hovering or focusing a row or an alternative sets `catalogueGhost` (after 100 ms, as the finder), the set's other ghosts come from `showProposalGhosts`. Below 1024 px the panel takes the right panel's place, as the finder does.
  "Apply all" calls `applyRoomProposal` with the picks in the proposal's order, as `productInputOf(card)`; on `refused` the named rows get "Could not be applied: locked / gone / the plan holds 500 products" and nothing changes; on `applied` the panel closes and the toast shows.
- [ ] **Step 4: Run** `pnpm test` and `pnpm typecheck` — PASS.
- [ ] **Step 5: Commit** `feat(room-budget): the room's budget panel`.

### Task 10: End to end and docs

**Files:**
- Create: `e2e/room-budget.spec.ts` (`test.use({ account: 'signed-in' })`, `/api/catalogue` answered by kind and sort with the `card()` shape of `catalogue-panel.spec.ts`)
- Modify: `CLAUDE.md` (Status line; a "Room budget" paragraph under Domain rules, with `room.budget` in the schema 7 paragraph; `src/features/roomBudget` in the structure), `docs/PLAN.md` (decision log row with the owner's answers to O1-O12 of 2026-12-02), `docs/plans/2026-11-24-phase-3b-roadmap.md` (D2, D3 done)

- [ ] **Step 1: Write the specs:**
  - a room with no budget shows only "Set a budget"; it opens the panel with the field focused;
  - a room with an empty sofa, coffee table and floor lamp and a TV stand with a bought product, budget set: selecting the room shows "Chosen 6 490 Kč · bought 6 490 Kč"; `K` opens the panel; the budget survives a reload (it is in the plan); the budget 30 000 gives three rows and "Apply all (3)";
  - "Swap" on the sofa, "Use" on a dearer one: the row says "Your pick", the other rows keep their products; over the budget the note appears and "Apply all" is disabled until "Rebalance the rest";
  - the budget 5 000: "The budget is too small", "Raise to …" makes it feasible;
  - "Apply all": three products in the shopping list, the toast "3 products added to Living room", "Undo" removes all three in one step;
  - keyboard only: Tab to the button, Enter, type the budget, Tab to Swap, Enter, Escape closes Alternatives, Escape closes the panel and the focus is on the room's button;
  - `/cs/editor`: the panel's heading in Czech.
- [ ] **Step 2: Run** `pnpm test:e2e --project=chromium e2e/room-budget.spec.ts` — PASS after fixes; then the whole suite `pnpm test:e2e` (all browsers) — PASS.
- [ ] **Step 3: Update the docs** listed above.
- [ ] **Step 4: Run** `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test` — PASS.
- [ ] **Step 5: Commit** `test(room-budget): the whole scenario` and `docs: the room budget`.
