# Right panel, slice 2 (the "Project" tab and the shopping button) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the editor's right panel holds only the selection; Rooms, the structure lock, Furniture on the plan and Plan image move into a "Project" tab of the left panel beside "Furniture"; the shopping list becomes a button with the sum in the project's header.

**Architecture:**
- The left column (`PlanWorkspace`) gets one `LeftPanel`: a tab list "Furniture" / "Project" (Radix Tabs from the `radix-ui` package already installed), the catalogue in the first panel, a new `ProjectTab` composing the four moved blocks in the second. Both panels stay mounted (`forceMount`), the inactive one hidden, so the catalogue's search and the plan image's file input survive a switch.
- The tab and the fold are remembered for the visit (`sessionStorage`, `visitFlags.ts`, as slice 1 does for "More" and the right panel). The right panel renders only while something is selected.
- `ShoppingButton` (products feature) sits in `ProjectHeader` between "Saved" and "Export"; its words come from a pure `shoppingButtonText`. `ShoppingListDialog` and `ProductDialog` move from `PlanWorkspace` to `EditorScreen`, so the button also works in the 3D view.

**Tech Stack:** TanStack Start, React, Zustand, Tailwind v4 + shadcn/ui, `radix-ui` (Tabs), Paraglide, Vitest, Playwright.

**Spec:** no design doc; the decision is the `docs/PLAN.md` row of 2026-12-01 ("Part 2: Rooms, Furniture on the plan, Plan image and the structure lock into the 'Plan' tab on the left, the shopping list into the header"), with `docs/mockups/2026-12-01-right-panel/recommendation.md` (sections "Влево", "Риски"), `inventory.md` and `panels.html` variant C. Slice 1 is built (`feat/panel-slice-1`: icon row, "More", "Show panel" under 1024 px, Shift+L). Also read `docs/DESIGN.md` ("How moveinly applies it") and CLAUDE.md (editor sections).

## Mockup: the editor at 1280 × 800, sofa selected, "Project" tab open

```
┌────────────────────────────────────────────────────────────────────────────────────────────────┐
│ ▣ ‹ All projects │ Flat on Vinohradská      [ Plan | 3D ]     ☑ Getting started 2/5 ✓ Saved     │
│                                                              🛒 CZK 61,460   ⤓   EN · CS        │
├────────────────────────────────────────────────────────────────────────────────────────────────┤
│ [V R P W C D O | ↶ ↷ ]                                               ┌ Item ──── ⧉ ⟳ 🔒 🗑 ┐ │
│ ┌──────────────────────────┐                                         │ Name     Sofa         │ │
│ │ [Furniture][■ Plan ]   ⇤ │                                         │ W 228  D 95  H 84 cm  │ │
│ │ Rooms                    │                                         │ Product               │ │
│ │  Living room    25.52 m² │                                         │  Lund sofa, grey  ⋯   │ │
│ │  Bedroom        13.14 m² │              ( the plan )               │  CZK 18,990 · Bonami  │ │
│ │  Kitchen         4.06 m² │                                         │ Rotation 0°  Colour ● │ │
│ │ 🔒 Lock rooms, walls, …  │                                         │ Position  …           │ │
│ │ Furniture on the plan    │                                         │ ▸ More                │ │
│ │  Sofa         228 × 95   │                                         └───────────────────────┘ │
│ │  TV stand  covers a wind…│                                                                   │
│ │ Plan image               │                                                                   │
│ │  plan.png    Set scale   │                                                                   │
│ │  Opacity 40%  Lock  …    │                                   [ − 100% + ] [ ⤢ ]             │
│ └──────────────────────────┘        Hint: Drag the item, …                                     │
└────────────────────────────────────────────────────────────────────────────────────────────────┘
```

The header is one row in the app (drawn on two here for width). At 1280 px "Getting started" keeps its words (`xl`), "Export" and the shopping button show no words (they come at 1536 px, `2xl`); the cart shows its icon and the sum. With nothing selected the right column is empty and the plan has the room. "Furniture" shows the catalogue exactly as today (search, help line, entries by category).

## Open for the owner

The plan is built on the recommendations; a different answer changes only the tasks named.

| # | Question | Recommendation the plan builds on | Task |
|---|---|---|---|
| O1 | What is on the left: one panel with two tabs, or two panels stacked, or "Project" as a fold of its own? | One panel, tabs "Furniture" / "Project" (variant C of the mockup); the panel keeps its 240 px width and its place under the toolbar | 2 |
| O2 | The tab's name | **Owner, 2026-12-02: "Project" / cs "Projekt"** (not "Plan": the header's view switch is already "Plan" / 3D). The empty plan's hint names "Project" too | 2 |
| O3 | Which tab opens first, and is it remembered? | "Furniture" by default (most of the work is placing furniture; the e2e suite also starts there); the tab and the fold (open / folded) are remembered for the visit in `sessionStorage`, like "More" and the right panel in slice 1. The empty plan's hint points to the new place of "Add plan image" (copy in Task 2). Alternative: "Project" while the plan is empty (hides the catalogue on the first visit, and a default that depends on the plan is harder to predict) | 1, 2 |
| O4 | The right panel with nothing selected | Not rendered at all: no empty "Selection" landmark, and under 1024 px no "Show panel" until something is selected (the mockup: "with nothing selected it is not there") | 2 |
| O5 | Where the shopping button sits and what it shows | After "Saved", before "Export" (as in the mockup); the cart icon and the sum at every width, the words "Shopping list" from 1536 px (like "Export"); its name is "Shopping list" + the visible sum, its title "Open the shopping list (Shift+B)" + every sum. The sum is the **total of all products, bought included** (the list dialog's "Total"; the dialog also shows "of which bought") | 3, 4 |
| O6 | Several currencies, no prices, no products | Several: the sum of the currency most priced products use (ties: by code), then "+N" for the others ("CZK 61,460 +1"); the title lists all. Products, none priced: "Products: 3". No products: the icon alone (the button stays: the list can add a product that is not on the plan) | 3 |
| O7 | Below 1024 px | The left panel folded by default, as today; its one button is named by the remembered tab: "Show furniture" or "Show project" (the right panel already owns "Show panel"), the hide button "Hide furniture" / "Hide project". Header: cart icon and sum, no words | 2, 4 |
| O8 | Keyboard and shortcuts | A real tab list (Radix: arrows, Home / End, roving tabindex, activation on focus); shown, the panel takes the focus to the selected tab. **No new key** for the tabs (N / Shift+N still reach every room and item; Shift+B, Shift+L unchanged). A key for "Project" can be a later decision | 2 |
| O9 | The 3D view | The header button works there too: the shopping list and product dialogs move from the plan's workspace to `EditorScreen` (Shift+B stays plan-only, as today) | 4 |
| O10 | The moved blocks inside the tab | No card frames inside the panel (thin dividers instead) and no 160 px scroll per list: the "Project" tab scrolls as a whole | 2 |

**Owner's answers (2026-12-02):** the plan is accepted with the recommendations of O1 and O3-O10; O2: the tab is "Project" / "Projekt", not "Plan".

## Global Constraints

- **Git:** branch `feat/panel-slice-2` from `dev` (exists). Conventional Commits, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Merge into `dev` only after the whole e2e suite passes in Chromium, Firefox and WebKit (owner's rule), run locally before the merge. The implementer commits on the branch only: no push, merge or deploy.
- **Playwright** runs in the foreground with `--global-timeout` (decision of 2026-12-02), for example `pnpm test:e2e --project=chromium --global-timeout=1500000 e2e/left-panel.spec.ts`.
- **No new dependency:** Tabs come from `radix-ui` (already in `package.json`, `^1.8.1`, ships `Tabs`), wrapped as `src/components/ui/tabs.tsx` in the shadcn style of `switch.tsx`.
- **No schema change, no new store state:** the tab and the fold are view state in `sessionStorage`; the shopping sum is worked out from the plan (`shoppingList`, `budgetOf`).
- **Copy:** every new key in `messages/en.json` and `messages/cs.json` (a unit test checks). New and changed keys, exactly:

| Key | en | cs |
|---|---|---|
| `editor_tab_project` (new) | Project | Projekt |
| `editor_left_tabs_label` (new) | Furniture or project | Nábytek nebo projekt |
| `editor_project_show` (new) | Show project | Zobrazit projekt |
| `editor_project_hide` (new) | Hide project | Skrýt projekt |
| `editor_project_tab_empty` (new) | Rooms and furniture you add are listed here. | Zde se zobrazí místnosti a nábytek, které přidáte. |
| `editor_hint_empty` (changed) | Add a plan image under Project on the left or drop one on the plan, or choose Room to draw your first room. | Přidejte obrázek půdorysu v záložce Projekt vlevo nebo ho přetáhněte na plochu, nebo zvolte Místnost a nakreslete první místnost. |
| `editor_panel_label` (changed) | Selection | Výběr |

  The "Furniture" tab reuses `editor_items_title`; the button reuses `shopping_title`, `shopping_open`, `shopping_count`, `shopping_without_price`.
- **Components:** one per file; state and effects in `use*.ts` hooks; pure helpers with tests; no file past ~250 lines; no two files in a folder differing only by case.
- **Design:** `docs/DESIGN.md`. The tab list looks like `ViewSwitch` (`bg-muted` track, the selected tab `bg-card` with `shadow-xs`, `text-sm font-medium`); focus rings `focus-visible:ring-ring ring-2`.
- **Test ids kept:** `shopping-open` (now the header button), `structure-lock`, `underlay-file-input`, `panel-show`, `panel-hide`, `panel-scroll`. Region names kept: "Rooms", "Furniture on the plan", "Plan image". The catalogue becomes the tab panel "Furniture" (role `tabpanel`, not `region`).

## Review Focus

1. **A switch of tab loses nothing:** a search typed in "Furniture", the scroll of the catalogue, a file picked for the plan image while "Project" was open. Expect them as they were after going there and back. Test in Task 2 (`left-panel.spec.ts`: "keeps the search across a switch").
2. **`sessionStorage` blocked or holding junk** (private mode, an old value): the defaults hold ("Furniture", folded under 1024 px, open above) and nothing throws. Test in Task 1 (`readVisitChoice` with a refusing storage and with `'x'`).
3. **The selection goes away while the focus is in the right panel** (the card's Delete icon, Escape, deleting from a list in "Project"): the whole right panel unmounts now, taking the focused control with it; the keyboard must keep working (the shortcuts listen on the document) and Tab must start from the page, not from a removed node. Test in Task 2 (delete by the card's icon, then `N` still selects).
4. **A crowded header:** 768 px, Czech, a failed save with "Try again", and a sum like "125 999,80 Kč +1": nothing overlaps or leaves the window. Test in Task 4 (`editor-layout.spec.ts`, new case with products).
5. **The button in 3D and with several currencies:** pressed in the 3D view it opens the list; with CZK and EUR products it shows one sum and "+1", and its title names both. Tests in Task 3 (unit) and Task 4 (e2e).

---

### Task 1: The left panel's tab and fold, remembered for the visit

**Files:**
- Modify: `src/features/editor/components/visitFlags.ts`, `src/features/editor/components/useVisitFlag.ts`
- Test: `src/features/editor/components/visitFlags.test.ts`

**Interfaces:**
- Produces:
```ts
// visitFlags.ts
PANEL_FLAGS.projectTab   // 'moveinly:editor:left-project-tab'   '1' = the "Project" tab, '0' = "Furniture"
PANEL_FLAGS.leftOpen  // 'moveinly:editor:left-open'       '1' open, '0' folded, absent = not chosen
/** The choice as written in this visit, or null when none was (or the storage refuses or holds junk). */
export function readVisitChoice(storage: FlagStorage | null, key: PanelFlag): boolean | null
// useVisitFlag.ts (second export beside useVisitFlag)
export function useVisitChoice(key: PanelFlag): readonly [boolean | null, (value: boolean) => void]
```

- [ ] **Step 1: Write the failing tests** in `visitFlags.test.ts`, `describe('a choice remembered for the visit')`: `readVisitChoice(memoryStorage(), PANEL_FLAGS.leftOpen)` is `null`; after `writeVisitFlag(…, true)` it is `true`, after `false` it is `false`; a stored `'x'` gives `null`; the `refusing` storage and `null` storage give `null`; `PANEL_FLAGS.projectTab` and `PANEL_FLAGS.leftOpen` are distinct from each other and from the two existing keys.
- [ ] **Step 2: Run** `pnpm test src/features/editor/components/visitFlags.test.ts`. Expected: FAIL (`readVisitChoice` is not exported).
- [ ] **Step 3: Implement** the two keys, `readVisitChoice` (same try/catch as `readVisitFlag`, `null` instead of a fallback; `readVisitFlag` may call it), and `useVisitChoice` (state initialised from `readVisitChoice(visitStorage(), key)`, the setter writes with `writeVisitFlag`).
- [ ] **Step 4: Run** the test again. Expected: PASS. Then `pnpm lint`.
- [ ] **Step 5: Commit** `feat(editor): remember the left panel's tab and fold for the visit`.

### Task 2: The left panel with "Furniture" and "Project"; the right panel is the selection only

**Files:**
- Create: `src/components/ui/tabs.tsx` (shadcn Tabs over `radix-ui`: `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`), `src/features/editor/components/LeftPanel.tsx`, `src/features/editor/components/useLeftPanel.ts`, `src/features/editor/components/ProjectTab.tsx`, `e2e/left-panel.spec.ts`, `e2e/support/editorPanels.ts`
- Modify: `src/features/editor/components/CataloguePanel.tsx` (only the catalogue: search, help, list; the fold button, the hide button and the `h2` go to `LeftPanel`; `CATALOGUE_DRAG_TYPE` stays exported here), `RoomsPanel.tsx`, `ItemsPanel.tsx`, `StructureLock.tsx`, `UnderlayPanel.tsx` (no card frame, no `max-h-40` list scroll: O10), `RightPanel.tsx` (nothing while nothing is selected), `PlanWorkspace.tsx` (`<LeftPanel />` in place of `<CataloguePanel />`; `RightPanel` holds `SelectionPanel` alone), `src/features/editor/state/constants.ts` (the comment of `WIDE_CANVAS_PX` names `LeftPanel`), `messages/en.json`, `messages/cs.json`

**Interfaces:**
- Consumes: `PANEL_FLAGS.projectTab`, `PANEL_FLAGS.leftOpen`, `useVisitFlag`, `useVisitChoice` (Task 1); `useSelectedThing` (`selection/useSelectedThing.ts`).
- Produces:
```ts
export type LeftTab = 'furniture' | 'plan'
export function useLeftPanel(): {
  tab: LeftTab
  setTab: (tab: LeftTab) => void
  /** null until the person folds or opens it: CSS decides then (open from 1024 px). */
  openChoice: boolean | null
  show: () => void          // focus then goes to the selected tab
  hide: () => void          // focus then goes to the show button
  showRef: RefObject<HTMLButtonElement | null>
  selectedTabRef: RefObject<HTMLButtonElement | null>
}
export function LeftPanel(): JSX.Element
export function ProjectTab(): JSX.Element   // RoomsPanel, StructureLock, ItemsPanel, UnderlayPanel, divided; editor_project_tab_empty while there are no rooms, walls, columns or items
// e2e/support/editorPanels.ts
/** Selects the left panel's tab by its visible name (when it is not selected) and returns its tab panel. */
export async function showLeftTab(page: Page, name: string): Promise<Locator>
```
- Markup decisions: the tab list has `aria-label={m.editor_left_tabs_label()}`; tab names `m.editor_items_title()` and `m.editor_tab_project()`; both `TabsContent` use `forceMount` and the class `data-[state=inactive]:hidden` (Radix does not hide forced content itself); the "Project" panel is the scroller (`min-h-0 flex-1 overflow-y-auto`, `data-wheel-scroll`); the "Furniture" panel keeps the catalogue's own inner scroller. The hide button sits at the end of the tab row (`PanelLeftClose`, name `editor_catalogue_hide` or `editor_project_hide` by the tab); the folded state shows one button (`Sofa` icon with `editor_catalogue_show`, `Layers` icon with `editor_project_show`). The fold keeps today's CSS default (`hidden lg:flex` while `openChoice` is null).

- [ ] **Step 1: Write the failing e2e spec** `e2e/left-panel.spec.ts` (`test.use({ account: 'signed-in' })`), with `showLeftTab` in `e2e/support/editorPanels.ts`:
  - `'the left panel has Furniture and Project, and the lists live under Project'`: at 1280 × 800, the tab list "Furniture or project" has two tabs, "Furniture" selected; draw a room and add a sofa; region "Rooms" is hidden; `showLeftTab(page, 'Project')`; regions "Rooms", "Furniture on the plan", "Plan image" and `structure-lock` are visible inside the tab panel "Project"; the right panel (`complementary` "Selection") holds the region "Item" and none of "Rooms", "Furniture on the plan", "Plan image".
  - `'arrows move between the tabs, and the tab is remembered for the visit'`: focus the "Furniture" tab, `ArrowRight` selects and focuses "Project"; `Home` goes back to "Furniture"; select "Project", reload: "Project" is selected.
  - `'keeps the search across a switch'`: type `sofa` in "Search furniture", switch to "Project" and back, the search box still says `sofa`.
  - `'with nothing selected there is no right panel'`: on an empty plan no `complementary` "Selection"; at 900 × 800 no "Show panel" until a sofa is added, then "Show panel" is visible.
  - `'the card's Delete leaves the keyboard on the plan'` (Review Focus 3): add two sofas, the card's Delete icon; the right panel is gone; `N` selects the other sofa (region "Item" visible).
  - `'below 1024 px the left panel's button says which tab it opens'`: at 900 × 800 "Show furniture" is visible; click it, focus is on the "Furniture" tab; select "Project"; "Hide project" folds it and the focus is on "Show project"; reload: "Show project" is still the button (folded remembered); click it, "Project" is selected.
  - `'an empty plan says where the plan image is'`: the hint reads `Add a plan image under Project on the left or drop one on the plan, or choose Room to draw your first room.`
- [ ] **Step 2: Run** `pnpm test:e2e --project=chromium --global-timeout=900000 e2e/left-panel.spec.ts`. Expected: FAIL (no tab list).
- [ ] **Step 3: Implement** `tabs.tsx`, `useLeftPanel`, `LeftPanel`, `ProjectTab`, the slimmed `CataloguePanel`, the four blocks without frames, `RightPanel` returning `null` while `useSelectedThing()` is null, the `PlanWorkspace` wiring, and the copy rows of Global Constraints (`editor_tab_project`, `editor_left_tabs_label`, `editor_project_show`, `editor_project_hide`, `editor_project_tab_empty`, `editor_hint_empty`, `editor_panel_label`).
- [ ] **Step 4: Run** the spec again (Chromium, then `--project=webkit`). Expected: PASS. Then `pnpm test` (the message-key test), `pnpm typecheck` (after one `pnpm build`), `pnpm lint`.
- [ ] **Step 5: Commit** `feat(editor): a Project tab on the left; the right panel is the selection only`. (Older specs that look for the lists without opening "Project" fail until Task 5.)

### Task 3: What the shopping button says

**Files:**
- Create: `src/features/products/shoppingButton.ts`, `src/features/products/shoppingButton.test.ts`

**Interfaces:**
- Consumes: `ShoppingLine`, `Budget` (`#/domain`), `formatPrice` (`../price`).
- Produces:
```ts
export interface ShoppingButtonText {
  /** Beside the icon: a sum (with "+N" for other currencies), "Products: 3", or '' with no products. */
  visible: string
  /** The accessible name: "Shopping list" plus `visible` (WCAG 2.5.3). */
  name: string
  /** "Open the shopping list (Shift+B)", then every sum and the products without a price. */
  title: string
}
export function shoppingButtonText(lines: ReadonlyArray<ShoppingLine>, budget: Budget, locale: Locale): ShoppingButtonText
```

- [ ] **Step 1: Write the failing tests** (`describe('the shopping button')`, `plain()` for Intl's no-break spaces as in `roomBudgetText.test.ts`), locale `en`:
  - no lines: `visible` `''`, `name` `'Shopping list'`, `title` `'Open the shopping list (Shift+B)'`;
  - one CZK product 6146000: `visible` `'CZK 61,460'`, `name` `'Shopping list CZK 61,460'`, `title` `'Open the shopping list (Shift+B). Products: 1 · CZK 61,460'`;
  - two CZK products and one EUR product: `visible` `'CZK 61,460 +1'`, `title` contains `'CZK 61,460'` and `'€4.50'`;
  - one CZK and one EUR product (a tie): the currency first by code, `visible` `'CZK … +1'`;
  - two products without a price: `visible` `'Products: 2'`, `title` ends with `'Without a price, not counted: 2'`;
  - a bought product still counts in `visible` (the total, O5);
  - locale `cs`: `name` starts with `'Nákupní seznam'`.
- [ ] **Step 2: Run** `pnpm test src/features/products/shoppingButton.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement.** The leading currency is the one with the most priced lines (`lines` with `total !== null`, by `product.currency`), ties by code; its sum is `budget.totals`' `total`; parts of the title joined with `' · '` after `'. '`.
- [ ] **Step 4: Run** the test again. Expected: PASS.
- [ ] **Step 5: Commit** `feat(products): the words of the shopping button`.

### Task 4: The shopping button in the header, the list from both views

**Files:**
- Create: `src/features/products/components/ShoppingButton.tsx`
- Delete: `src/features/products/components/ShoppingPanel.tsx`
- Modify: `src/features/projects/components/ProjectHeader.tsx` (the button after `SaveIndicator`), `src/features/editor/EditorScreen.tsx` (renders `ShoppingListDialog` and `ProductDialog` once, for both views), `src/features/editor/components/PlanWorkspace.tsx` (without them and without `ShoppingPanel`), `e2e/products.spec.ts`, `e2e/editor-layout.spec.ts`

**Interfaces:**
- Consumes: `shoppingButtonText` (Task 3), `useShoppingList`, `setShoppingListOpen` (editor store). `ProjectHeader` is rendered inside `EditorStoreProvider` (it is `EditorScreen`'s `header`), so the button reads the store directly.
- Produces: `export function ShoppingButton(): JSX.Element` — a ghost `Button size="sm"` with `data-testid="shopping-open"`, `aria-label={name}`, `title={title}`, `aria-keyshortcuts="Shift+B"`; `ShoppingCart` icon, `<span class="sr-only 2xl:not-sr-only">Shopping list</span>` only when `visible` is not empty (else the words show from `2xl` beside the icon alone), then `visible` in `tabular-nums`.

- [ ] **Step 1: Update and add the failing e2e:**
  - `products.spec.ts`: the expectations `'Products: 1'` and `'Products: 1 · €4.50'` on `shopping-open` become its name: `toHaveAccessibleName('Shopping list €4.50')`; the large-list test drops its "Show panel" step at 820 px (the button is in the header at every width); new test `'the shopping button opens the list in the 3D view too'`: a product, then the header's "3D", then `shopping-open`, the dialog "Shopping list" is visible, Escape returns the focus to `shopping-open`.
  - `editor-layout.spec.ts`: add `shopping: header.getByTestId('shopping-open')` to `headerParts`; new test `'at 768 px in Czech, a long sum in two currencies leaves the header apart'` (Review Focus 4): add through the list's form a product `Pohovka` at `125999.80` CZK and `Lampa` at `4.5` EUR, make the save fail, then `expectApart` on the header parts; the button shows `+1`.
- [ ] **Step 2: Run** `pnpm test:e2e --project=chromium --global-timeout=1500000 e2e/products.spec.ts e2e/editor-layout.spec.ts`. Expected: FAIL (no button in the header).
- [ ] **Step 3: Implement** `ShoppingButton`, put it in `ProjectHeader`, move the two dialogs to `EditorScreen` (inside `EditorStoreProvider`, after the workspace), delete `ShoppingPanel`.
- [ ] **Step 4: Run** the two specs in Chromium and WebKit. Expected: PASS. Then `pnpm typecheck`, `pnpm lint`.
- [ ] **Step 5: Commit** `feat(editor): the shopping list as a button with the sum in the header`.

### Task 5: The other e2e specs find the lists under "Project"

**Files:**
- Modify (lists under "Project"): `e2e/editor-details.spec.ts`, `history.spec.ts`, `items.spec.ts`, `locks.spec.ts`, `main-scenario.spec.ts`, `openings.spec.ts`, `outdoor.spec.ts`, `panel.spec.ts`, `polygon-rooms.spec.ts`, `projects.spec.ts`, `room-budget.spec.ts`, `rooms.spec.ts`, `schema-v4.spec.ts`, `structures.spec.ts`, `underlay.spec.ts`, `view3d.spec.ts`, `walls-b.spec.ts`
- Modify (the catalogue is a tab panel): every `getByRole('region', { name: 'Furniture', exact: true })` in `a11y`, `align`, `catalogue-panel`, `catalogue-taste`, `getting-started`, `history`, `items`, `locks`, `main-scenario`, `panel`, `products`, `editor-layout` (cs: `Nábytek`) becomes `getByRole('tabpanel', { name: …, exact: true })`

**Interfaces:**
- Consumes: `showLeftTab(page, name)` (Task 2).

- [ ] **Step 1: Run** `pnpm test:e2e --project=chromium --global-timeout=3000000` and keep the list of failures (the red the Task 2 commit announced).
- [ ] **Step 2: Fix each failing spec** with these rules:
  - before the first look at "Rooms", "Furniture on the plan", "Plan image" or `structure-lock` in a test: `await showLeftTab(page, 'Project')`; before adding from the catalogue after that: `await showLeftTab(page, 'Furniture')` (put it inside each spec's own `addFromCatalogue` helper);
  - an assertion that a list is absent (`toHaveCount(0)` on "Rooms" with no rooms) opens "Project" first, so it does not pass merely because the tab is hidden;
  - `underlay.spec.ts`, `projects.spec.ts`, `main-scenario.spec.ts`: `setInputFiles` on `underlay-file-input` works with "Project" closed (the panel is mounted); open "Project" before looking at the region "Plan image";
  - `items.spec.ts:332` ("let go over a panel instead of the plan"): drag onto the region "Item" (the right panel) instead of "Rooms"; the fold test at its end uses "Hide furniture" / "Show furniture" and expects the focus on the "Furniture" tab, not on the search box (O8);
  - `panel.spec.ts` "below 1024 px …": "Furniture on the plan" is looked for after `showLeftTab(page, 'Project')`, and at 1280 px the right panel holds "Item";
  - `a11y.spec.ts` "the editor with a room and an item selected": one more `audit(page, testInfo, '/editor (plan tab)')` after `showLeftTab(page, 'Project')`.
- [ ] **Step 3: Run** the whole suite in Chromium again. Expected: PASS (known flaky tests: `docs/reviews/flaky-tests.md`).
- [ ] **Step 4: Commit** `test(e2e): the lists are under the Project tab, the catalogue is a tab panel`.

### Task 6: Docs and the whole check

**Files:**
- Modify: `CLAUDE.md`, `docs/PLAN.md`, `docs/mockups/2026-12-01-right-panel/inventory.md` (a line at the top: "slice 2 built, see the plan")

- [ ] **Step 1: CLAUDE.md**, in "Domain rules" after the context-menu line, one paragraph: the left panel (`LeftPanel`) has two tabs, "Furniture" (the catalogue, `CataloguePanel`) and "Project" (`ProjectTab`: Rooms, the structure lock, Furniture on the plan, Plan image), both mounted, the tab and the fold remembered for the visit (`visitFlags.ts`); the right panel (`RightPanel`) is the selection's card only and is absent with nothing selected; the shopping list opens from `ShoppingButton` in the project's header (sum per `shoppingButtonText`, Shift+B), its dialogs live in `EditorScreen` for both views. Change the Status line "Phase 1, M5 … a furniture catalogue" only if it names the right panel (it does not today).
- [ ] **Step 2: docs/PLAN.md**, a decision-log row dated the day of the owner's answers: slice 2 built as in this plan, with the answers O1-O10 (in Russian, like the rows around it).
- [ ] **Step 3: Run** `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, then the whole e2e suite in all three browsers: `pnpm test:e2e --global-timeout=5400000` (or one `--project` at a time). Expected: all PASS.
- [ ] **Step 4: Commit** `docs: the editor's left tabs and the shopping button`.
