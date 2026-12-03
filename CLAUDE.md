# moveinly

Web app for planning and visualizing how a new, still empty apartment will be furnished.
The user builds a floor plan, places furniture with real dimensions, adds real products by store link,
uploads photos of the empty rooms, and gets AI renders of the rooms with those exact products.

Full plan, phases, decision log and open questions: `docs/PLAN.md`. Read it before any non-trivial task.

## Status

Phase 0 scaffold is in place: TanStack Start app, Tailwind v4 + shadcn/ui, Paraglide (`en`, `cs`), ESLint, Prettier, Vitest, Playwright, CI workflow.
Deployed to Cloudflare Workers: https://moveinly.moveinly.workers.dev (`pnpm run deploy`; no automatic deploy from CI yet). The visual system is chosen: `docs/DESIGN.md` (Notion style), theme tokens in `src/styles.css`.
Phase 1, M1 (domain) is done: `src/domain` has the plan schema (now version 7), migrations entry point, units and geometry. Phase 1, M2 (canvas) is done: `/editor` with grid, zoom, pan and scale bar; rooms drawn as rectangles or corner by corner; select, move, delete; exact wall length by typing; corner handles (drag, add, remove); snapping to the grid and to neighbouring rooms. 
Phase 1, M3 (underlay) is done: a plan image (PNG, JPG, WebP) can be added, scaled from a known length, faded, locked, replaced and removed, and rooms are traced over it. 
Phase 1, M4 (walls, openings, items) is done: free walls and partitions; doors and windows placed in walls; furniture from a small preset list, with rotation, snapping and an overlap warning. 
Phase 1, M5 (history and UX) is done: undo/redo, a furniture catalogue with search and drag onto the plan, resize handles, item colours, door swing control, a context menu. 
Plan schema version 3 is in place (shapes of furniture, columns, kinds of rooms and of their edges). 
Phase 1, M6 (saving) is done: projects are kept in the browser (IndexedDB), saved automatically, listed on `/projects`, exported to and imported from a JSON file. 
Phase 1, M7 (polish) is done except the deploy: the view fits the plan when a project opens, new items land where they can be seen, `?` lists the shortcuts, the home page explains the product (since 2026-11-30 as six steps on one stage), an e2e test walks the main scenario.
The interface for schema version 3 is done too: columns, round and corner furniture, balconies, loggias and terraces with a wall, a railing or nothing on each side.
Phase 1 is complete in code.
The 3D view (Phase 4, the simple viewer) is done: the editor switches between the plan and a model of it that can be turned and zoomed; nothing is edited in 3D.
The second round of manual review (`docs/reviews/2026-11-14-manual-testing.md`, 13 items) is done: opening handles and copies, labels over furniture, shared walls that move together, a wall that divides a room,
schema version 4 (passages, sliding doors, stacking), kitchen units and a larger catalogue, furniture models in 3D.
Phase 3 (products by link, shopping list, budget) is built: schema version 5.
Phase 3b has started: the taste quiz (`/style`, `docs/superpowers/specs/2026-11-24-taste-quiz-design.md`) is built; the free space around an item and the "does it fit here" check are built in the domain (C1-C2); the catalogue's data (B2) is built: nightly feed import, sizes from product pages, search; its interface (B8, C4) is built too: "Find in catalogue" by an item, the product's ghost on the plan, the page `/catalog` (`docs/plans/2026-11-24-phase-3b-roadmap.md`).
The third round of manual review (`docs/reviews/2026-11-22-manual-testing.md`, 8 items) is done: all eight items are built (stacking, forgiving room division, the wall grab cue, alignment, locks, sizes from the shop's page, "size as the product", a price comparison link).
Phase 2 (accounts and cloud) has started: decisions in `docs/PLAN.md`, the plan in `docs/plans/2026-11-14-phase-2-preparation.md`.
Projects live in an account (2026-11-30, `docs/superpowers/specs/2026-11-30-projects-under-account-design.md`; parts 1 and 2 are built and deployed): signed out, no project is shown or opened; the browser database (IndexedDB) holds the signed-in account's copies and is what the editor reads and writes.
On the site since 2026-12-01/02: the home page for a signed-in person, the catalogue's style scores (B6 step 3, the nightly job on), `/catalog` kinds in folding room groups, the country in `/account`, the right panel's slice 1 (the icon row and "More"), the logo and icons (`docs/brand/`), the Google sign-in bound to the tab that started it (security review M2), the import's database size warning.
Built, not deployed: product colour in 3D (schema v7, `feat/3d-product-colour`, a separate deploy); the legal texts (`feat/legal-texts`, not to be merged until the owner says so).
Released 2026-12-03 as one package: plan schema 7, the room budget D1 (variant A, below) and the right panel's slice 2 (`docs/superpowers/plans/2026-12-02-right-panel-slice-2.md`: tabs "Furniture" and "Project" on the left, the selection alone on the right, the shopping list in the header), after the owner looked at them on the shared preview (`docs/preview.md`). Local development runs on the Neon branch `preview-d1`. Reviews: `docs/reviews/2026-12-02-security-review.md`, `docs/reviews/flaky-tests.md`.
Milestone "first users" (`docs/superpowers/plans/2026-12-03-first-users.md`): the feedback server is built, not deployed (`feat/feedback-server`: tables `feedback` and `product_events`, migration 0007 not applied anywhere, `POST /api/feedback`, `stripMetadata`); the form, the mail, the owner's list, the events from the app and retention are later tasks.
Do not build Phase 2+ features (accounts, cloud sync, link parsing, AI render, billing) unless explicitly asked.

## Owner and collaboration rules

- Solo developer: Oleh, frontend engineer (React, TypeScript, TanStack). Strong on FE, wants guidance on BE, DB and architecture.
- For any decision about business logic, architecture or tech stack: **propose 2-3 options with trade-offs and a recommendation, then wait for the answer**. Do not pick silently.
- Every accepted decision goes into the decision log in `docs/PLAN.md` (date, decision, reason).
- Keep answers short. No filler.
- Chat language: Russian. Code, comments, commits, docs in `CLAUDE.md`: English. UI copy: English and Czech.

## Product context

- Goal: a paid product, not a portfolio piece.
- The product must be valuable **without AI rendering**. The planner itself (plan, real dimensions, real products, budget) is the core. AI render is one feature on top, added later.
- Primary user for Phase 1: a person who bought or rents a new apartment (often a new-build, empty) and plans furniture before or right after moving in.
- Later audiences (B2B): realtors, architects/interior designers, property developers. Keep the data model and UI neutral enough to serve them, but do not build B2B features yet.
- Markets: global (EN) plus Czechia/Slovakia. Czech locale is required from the start.
- Niche vs competitors: the whole move-in workflow in one place. Existing tools cover only parts
  (floor planners without real products, AI staging without a plan, retailer tools locked to one catalog).
- Core loop (final product): plan -> place items -> add products by link -> shopping list and budget -> upload room photos -> AI render.

## Tech stack

Decided:
- **TanStack Start 1.x** (full-stack React, Vite 8), TanStack Router, TanStack Query, TanStack Form
- TypeScript strict
- Editor state: Zustand (with undo/redo history)
- Phase 1 persistence: IndexedDB in the browser, behind a `ProjectRepository` interface so a server implementation can replace it in Phase 2
- ESLint + Prettier
- Hosting: Cloudflare Workers (free plan: 10 ms of CPU per request, so anything heavy on the server needs a second thought). Decided 2026-11-14; Vercel was dropped
- Units: metric only in Phase 1
- Locales: `en` (default), `cs`
- UI: Tailwind CSS v4 + shadcn/ui
- 2D editor canvas: react-konva (loaded with `lazy` inside `ClientOnly`: Konva cannot render on the server)
- Validation: Zod (plan document schema, forms, later server functions)
- Browser storage: Dexie (IndexedDB), including underlay images as blobs
- i18n: Paraglide JS (verify the TanStack Start 1.0 integration in current docs before wiring it; if it does not fit, stop and propose alternatives)
- Tooling: pnpm, Vitest, Playwright
- Phase 2+: PostgreSQL + Drizzle ORM

- Accessibility checks in e2e (2026-12-02): `@axe-core/playwright` (`e2e/a11y.spec.ts`, WCAG 2.0-2.2 A/AA on the main screens; a `serious` or `critical` violation fails it; findings in `docs/reviews/2026-12-02-a11y.md`)
- 3D view: react-three-fiber (`three`, `@react-three/fiber`, `@react-three/drei`), loaded lazily, rendering the same plan document
- Catalogue interface (2026-11-30): Motion (`motion/react` through `LazyMotion` with `domAnimation` and `MotionConfig reducedMotion="user"`: `CatalogueMotion`; timings in `src/features/catalogue/motion.ts`, equal to the `--duration-*` / `--ease-*` tokens in `src/styles.css`) and TanStack Virtual (`@tanstack/react-virtual`), both only in the catalogue's lazily loaded chunk

Proposed for later phases, not yet confirmed (ask before installing):
- Auth: Better Auth. Files: Cloudflare R2. Postgres hosting: Neon

Later phases (do not add yet): background jobs (Inngest or Trigger.dev), image models, Stripe.

### Stack notes

- TanStack Start 1.0 became stable in October 2026. Many tutorials describe the RC and are outdated
  (removed APIs, Vite 7). Always check the current official docs at https://tanstack.com/start before writing Start-specific code.
- Server logic lives in server functions and server routes. No separate backend service for now.
  Keep domain logic in plain TypeScript modules so it can be extracted later.
- Import alias: `#/*` maps to `src/*` (scaffold default, also used by shadcn in `components.json`).
- i18n: messages in `messages/{en,cs}.json`, compiled by the Paraglide Vite plugin into `src/paraglide` (git-ignored).
  Locale comes from the URL: `en` has no prefix, `cs` lives under `/cs`. Routes are declared without a prefix;
  `src/router.tsx` (rewrite) and `src/server.ts` (middleware) handle localization. Every new message key must exist in both files (a unit test checks it).
- The app is built for the Workers runtime with `@cloudflare/vite-plugin` (`wrangler.jsonc`; the entry is `src/server.ts`). `pnpm dev` and `pnpm start` run it in the same runtime locally (workerd),
  so server code must not rely on Node-only APIs beyond what `nodejs_compat` gives.
- The home page (`/` and `/cs`) is prerendered at build time (`prerender` and `pages` in `vite.config.ts`) and served as a file, without running the Worker.
  It is one stage with six steps (`src/features/home`: `HomeStepper`, the pure `stepper.ts`, `useStepper`, one picture per step in `pictures/`): the steps move on every 4 s until a step is picked or focused, never under reduced motion; they wait while the pointer is over the stage's picture or the list, or the focus is inside them, and `StepperToggle` by the bar pauses and plays them (WCAG 2.2.2; not shown under reduced motion; it sits outside the part that holds them, so Play pressed with the mouse plays at once); nothing on it reads the session.
  A page goes on that list only if it shows the same thing to everyone (nothing from the session or the browser database in its first HTML); each language is its own entry.
  On the home page only the buttons under the steps change once the browser knows who is there (`src/features/home/HomeActions.tsx`, `visitor.ts`): a guest's two buttons, or "Open my projects" and "Continue: <the next step of Getting started>".
  Both sets and a never-seen sizer share one grid cell, so the box never changes size; the guest's buttons are in the HTML but hidden until a guest is known (at once when this browser remembers no account, else after the session's answer). The header logo (`LogoLink`) always leads to `/` and reads no session; the projects are the header's "Projects" (`ProjectsLink`, `src/components/layout/`, the same for everyone: a guest lands on the welcome).
- Analytics (owner, 2026-12-03): Cloudflare Web Analytics only, no cookies and no banner; the beacon (`src/lib/analytics.ts`, the site's public token there) is in the root head only of the build `pnpm run deploy` makes (`MOVEINLY_ANALYTICS=on`, `__ANALYTICS__` in `vite.config.ts`), so the preview, local development and e2e never count. Workers Logs are on (`observability` in `wrangler.jsonc`, since 2026-11-14).
- The build's commit and time are compiled in (`define` in `vite.config.ts`, read through `src/lib/build.ts`) and shown at the bottom of the shortcuts dialog (`BuildLabel`).
- Scaffolded with `@tanstack/cli` (`.cta.json` records the add-ons). Pinned for now: TypeScript 6, ESLint 9, Paraglide 2.x, as shipped by the CLI.

## Domain rules

- All real-world dimensions are stored as **integer millimeters**. Convert to cm/m only in the UI.
- Canvas coordinates are derived from mm through a single scale function. Never store pixels.
- A plan is a versioned document (`schemaVersion`). Any change to its shape needs a migration function.
- A 3D view is planned. The plan document is the single source of truth and must carry heights (ceiling, openings, items).
  Geometry code must not depend on the rendering library (Konva now, three.js later).
- Every plan document enters the app through `parsePlan` (`src/domain/plan/migrations.ts`): it migrates, then validates. Do not call `planSchema.parse` on stored or imported data directly.
- Coordinates: X grows right, Y grows **down**. Item position is the centre of its footprint; rotation is in degrees.
- A room is its **inner contour**; its walls are derived from the edges (`roomWalls`), never stored. Free walls and partitions are stored in `walls`.
  A room edge is identified by the id of its start point. Wall thickness is a plan-level default with an optional per-edge override.
- Adjacent rooms sit one wall thickness apart. An opening has one host (a room edge or a free wall) and cuts through the whole wall band.
- The schema checks shape and references. Geometric soundness (for example a self-intersecting room) is checked by separate functions, so the editor can hold intermediate states.
- Code outside `src/domain` imports from `#/domain`. An ESLint rule keeps React, Konva, Zustand, Dexie and app code out of `src/domain`.
- Editor interaction: Konva layers do not listen to events. The canvas container handles pointers itself and hit-tests with domain functions;
  anything the user edits on the selected room (dimensions, corners) is an HTML control laid over the canvas, so it works with the keyboard and screen readers.
  The store refuses edits that would make a room invalid (crossing walls, no area), so a committed room is always a simple polygon.
- Selection is one thing at a time: `selection` in the editor store (`room`, `wall`, `opening` or `item`). Exact sizes of the selection are edited in `SelectionPanel`.
- Openings (`src/domain/plan/openings.ts`): an opening is measured along its host line (`openingHostLine`: a room's inner edge or a free wall's centre line).
  A door also stores `hinge` (`start`/`end` of the opening along the host) and `swing` (`left`/`right` of the host direction as seen on screen); this is schema version 2.
  After any edit to rooms or walls the store runs `reconcileOpenings`: openings keep their place on the plan when the start of their host moves, are pulled back inside the host, and an edit that leaves no room for one is refused.
  Openings never overlap, also across hosts (two rooms sharing a wall). A real corner cannot be removed while a wall meeting in it has an opening.
- Undo/redo (`src/features/editor/state/history.ts`): the store records the plan before every change to rooms, walls, openings or items (a subscription, so new actions need no extra code).
  A drag or a held key is one step (`beginHistoryGroup` / `endHistoryGroup`, called from document-level listeners in `EditorScreen`). The plan image is not part of the history.
- When an edit is refused for a reason the plan does not show, the store sets `notice`; `Hint` shows it until the plan, selection or tool changes.
- Everything on the plan must be reachable without a pointer: `N` / `Shift+N` walk the selection (`selectNext`), rooms and items also have lists.
- Items (`src/domain/geometry/items.ts`): overlaps are a warning, not a rule. `collidingItemIds` flags items that overlap a wall or another item (heights are compared; items up to 50 mm tall, such as rugs, never collide with other items).
  The store keeps the result in `collidingItemIds`. The furniture catalogue (`src/features/editor/items/catalogue.ts`) and the colour palette (`palette.ts`) are plain data; search matches names in both locales.
- Shared walls are worked out, not stored (decision of 2026-11-14): `linkedEdges` (`src/domain/plan/roomEdges.ts`) finds the edges of other rooms that are the other face of a wall,
  `moveRoomEdge` moves them together (drag a wall of a room on the canvas, or the arrow keys on its dimension button). `splitRoomByWall` / `mergeRooms` (`roomSplit.ts`) turn a free wall
  that runs from wall to wall into a wall two rooms share, and back; `addWall` does the split as a second undo step. Openings are re-hosted by their place on the plan.
  A free wall being drawn is straightened and joined to the face it reaches (`wallJoin.ts`, `canvas/wallEnds.ts`).
  Dividing is forgiving (review of 2026-11-22, `plan/wallAcross.ts`): `divideCheck` says whether a free wall is `ready`, would divide the room if carried to its walls (`extend`),
  or cannot (`blocked`, `not-in-room`). `divideIfAcross` runs after a wall is drawn or reshaped and divides when the wall reaches, or its ends were drawn into the room's own wall
  (a gap the user left is never closed by itself); the explicit
  action (`splitRoomAtWall`, in the panel and the menu) carries the wall to the room's walls first. A near miss sets the notice `wall-stops-short`.
  The wall of a room under the pointer is `hoveredWall`: it is marked, the cursor shows which way it moves (`wallCursor`), and `Hint` says it can be dragged.
- Draw order on the canvas (`RoomsLayer`): floors and walls, columns, openings, items from the lowest up (`itemsInDrawOrder`), then room labels, so a caption is never hidden by furniture;
  `roomCaptionPoint` puts a room's name in a free place. A selected door or window has a handle on each end (`OpeningOverlay`, `resizeOpening`).
- The catalogue (`items/catalogue.ts`) is data: an entry may carry `elevation` (things that hang: wall units, a mirror, a radiator), `clearanceUnder`, `seatHeight` and a shape.
  Kitchen units are ordinary items in standard widths that snap to each other and to walls; a kitchen run as one object is not built.
- Every action on the selection is in the context menu (`SelectionMenu`, opened by right click, long press, the menu key or Shift+F10) and on a key (the target; the actions without a key yet are listed in `docs/PLAN.md`. Rule of 2026-12-01, it replaced "three ways").
  In the panel an action may be an icon or sit under "More": Duplicate, Rotate 90°, Lock and Delete are icons on the card's title line (`SelectionActions`, `panelActions.ts`: a test presses the key each tooltip names);
  the item card is name and sizes, its product (rarer product actions under ⋯, `ProductMenu`), turn and colour, "Position", then "More" (`ItemMore`: shape, height above the floor, room under it, line up with, warnings; open or folded for the visit, `visitFlags.ts`).
  Below 1024 px the right panel waits behind "Show panel" (`RightPanel`, remembered for the visit).
- The editor's panels (slice 2, 2026-12-02): the left panel (`LeftPanel`, under the toolbar) has two tabs (Radix Tabs, `components/ui/tabs.tsx`), "Furniture" (the catalogue, `CataloguePanel`) and "Project" (`ProjectTab`: Rooms, the structure lock, Furniture on the plan, Plan image, without card frames; the tab scrolls as a whole).
  Both tabs stay mounted (a search or a picked plan image survive a switch); the tab and the fold are remembered for the visit (`useLeftPanel`, `visitFlags.ts`); folded, one button names the tab it opens ("Show furniture", "Show project"). No key for the tabs.
  The Furniture tab lists the pieces by room (owner, 2026-12-03): one list of rooms for the editor and `/catalog` (`ITEM_CATEGORIES`; `/catalog` shows the rooms its shops sell for, `kindGroups.ts`), one disclosure component (`src/components/groups/RoomGroup.tsx`: icon `CATEGORY_ICONS`, count, `aria-expanded`); the living room alone is open at first, the open rooms are remembered for the visit (`furnitureGroups.ts`, `useFurnitureGroups`); a search opens every room with a match and hides the rest, clearing it gives the rooms back. E2E specs open a folded room with `openFurnitureRoom`.
  The right panel (`RightPanel`) is the selection's card only and is not there at all while nothing is selected.
  The shopping list opens from `ShoppingButton` in the project's header (after "Saved"; Shift+B on the plan): the cart and the sum of the currency most products use, "+N" for the others (`shoppingButtonText`, the total, bought included);
  under 1280 px a short sum ("126 tis. Kč", no "+N"), and while a save has failed the cart alone; the exact sums are in its name and title. `ShoppingListDialog` and `ProductDialog` live in `EditorScreen`, so the button works in the 3D view too.
  E2E specs reach the tabs through `showLeftTab` (`e2e/support/editorPanels.ts`).
- Schema version 3 (`docs/superpowers/specs/2026-11-13-schema-v3-design.md`): an item has a `shape` (`rect`, `ellipse`, or `l` with a notch at its front); `width`/`depth` stay the bounding box.
  Use `footprintOutline` to draw, `footprintContainsPoint` to hit-test and `footprintParts` (convex pieces) for overlaps; `itemPolygon` is only the box.
  Columns live in `structures`, not in `items`. A room has a `kind` (`room`, `balcony`, `loggia`, `terrace`; everything but `room` is outdoor area, see `planAreas`),
  and each edge a `boundary` on its start point (`wall` when absent, `railing`, `none`). Only `wall` edges host openings; an open edge has a zero-thickness wall polygon.
- Schema version 4 (`docs/superpowers/specs/2026-11-14-schema-v4-design.md`): an opening can be a `passage` (a gap, no leaf); a door has an `operation` (`swing`, `sliding`, `pocket`),
  and for a sliding or pocket door `hinge` is the side the leaf goes to (`slidingLeafSpan`, `isLeafBlocked`). A window is "to the floor" by its sill (`isFloorLength`), not by a field.
  Items have a `u` shape and optional `clearanceUnder`, `seatHeight`, `ignoreOverlap`: one item is not in another's way when it fits under it (`itemsCollide` in `geometry/items.ts`).
  `windowBlockingItemIds` (`plan/clearance.ts`) flags furniture covering most of a window, next to `doorBlockingItemIds`.
- Schema version 5 and products (Phase 3, `docs/superpowers/specs/2026-11-15-phase-3-products-design.md`): the plan has `products` (a name, and optionally a link,
  a shop, `price` as an integer in the smallest unit of `currency`, an image address, sizes in mm, a note, `bought`); `item.productId` points at one, several items may share it.
  `shoppingList` and `budgetOf` (`src/domain/plan/products.ts`) are worked out, never stored; sums are per currency. `parsePrice` reads a price as people write it.
  A shop's page is read on the server (`src/server/products`: `lookUpProduct` fetches with care, `parseProductPage` reads JSON-LD and OpenGraph); the browser asks through `lookUpProductFn`.
  UI in `src/features/products` (pure `productForm.ts` and `price.ts`, hooks `useProductForm`, `useProductLookup`, `useShoppingList`, one component per file); which dialog is open is editor state (`productEditor`, `isShoppingListOpen`).
- Schema version 6 (`docs/superpowers/specs/2026-11-22-schema-v6-design.md`): an item may stand on another (`standsOn`); `locked` on rooms, walls, openings, items and columns and
  `sizeFromProduct` on items (see the size link below). `settleStacking` (`src/domain/plan/stacking.ts`) keeps `elevation` equal to the top of what an item stands on,
  drops a link when the item is no longer over its support, and stands the item named in `placed` (the one just added or moved) on what it was put over when its kind is in `SURFACE_KINDS` (a table lamp);
  other items are never taken up by something moved under them. Both the plan and the 3D model read `elevation` only.
  Every change to an item goes through `updateItem` (which settles the stacking) or calls `settleStacking` itself; moving and turning use `moveWithRiders` / `rotateWithRiders`.
- Locks (review of 2026-11-22, `src/domain/plan/locks.ts`): `locked` on a room, wall, column, opening or item means it cannot be moved, reshaped or deleted; its name, colour and product can change.
  A door or window is also held by the room or wall it is in, and by the room on the other side of a shared wall (`isLocked`); it is compared by its place on the plan, not by its offset,
  and no door or window can be put into a held wall. A locked item that stands on another stays where it is on the plan when its support moves (it does not ride) and follows the support's height;
  its `standsOn` and `elevation` may then change, but not by hand. A copy of a locked thing is not locked. The structure switch sets or clears the flag on everything: it does not remember single locks. The rule is enforced in one place: the `set` every slice gets (`editorStore.ts`) refuses a change for which
  `violatesLocks(before, after)` is true and sets the notice `locked`, so no action needs its own check. Undo and redo are not checked, and a change that unlocks a thing may change it as well. `setStructureLocked` locks every room, wall, column, door and window at once.
  In the interface: `L`, the panel (`PanelFrame`), the context menu, `LockBadge` on the plan in place of the handles, a mark in the lists, and the switch in the rooms list (also `Shift+L` and the context menu of a room, wall, column, door or window: `toggleStructureLock`).
- Placing furniture by what is around it (review of 2026-11-22, `src/domain/plan/align.ts`): `clearances` measures from each side of an item's bounding box to the nearest wall face met going straight out from the item's middle (so an item partly in a wall is against the face it crossed)
  (a room's wall or a free wall; other furniture is not in the way); `centredBetweenWalls`, `flushToWall`, `withWallOffset` and `alignedWith` return where the item's centre goes, `alignmentGuides` the lines it is on.
  One action, `alignItem(itemId, command)` (`state/alignSlice.ts`), moves through `moveItem`, so riders follow and locks hold; it sets the notice `no-wall-there`.
  In the interface: the "Position" block of the item panel (`selection/ItemAlign.tsx`, `useItemAlign`), `X` / `Y`, the context menu (`menu/ItemAlignMenu.tsx`), the distances written on the plan (`ItemDistances`).
  While an item is dragged, `middleSnap` (`canvas/alignSnap.ts`) pulls its middle to the middle between two walls or of another piece (only on an axis where the ordinary snapping caught no wall or corner: `snapInPlanWithTargets`), and `guides` in the store are drawn by `AlignmentGuides`; Alt turns both off.
  There is no multi-selection: lining up with another piece is a command that names that piece.
- Free space around an item (Phase 3b, C1-C2, `docs/superpowers/specs/2026-11-25-free-space-design.md`): `freeSpaceAround(plan, itemId, { height })` (`plan/freeSpace.ts`) gives, in the item's own frame, how far each side (`left`, `right`, `back`, `front`) can move out before it runs into something
  (first contact; null beyond `MAX_REACH`), `maxWidth` / `maxDepth`, and the kinds of limit the place already breaks (`conflicts`). `fitsInPlace(plan, itemId, { width, depth, height })` (`plan/fitsInPlace.ts`) says whether a product fits and where its centre goes,
  or `too-tall` / `no-room`: a side against something (10 mm or less, or in a wall) stays there, depth never slides, width slides while the product still covers the place.
  It asks only `contactsOf`: the same search for what stops each side, cut short once it can only end beyond 11 mm (2026-12-01, "Speed" in the spec); `fitsInPlace.equivalence.test.ts` holds it to the search as it was (`*.reference.fixture.ts`, test-only), and `scripts/bench/fit-in-place.ts` times it.
  The limits (`plan/freeSpaceLimits.ts`: walls and railings, other items, door swings, windows for a tall product) use the same rules as the warnings (`buildingObstacles`, `itemsCollide`, `blocksDoor`, `coversWindow`), and a test checks that what fits raises no warning. The interface is the catalogue's panel (C4, below).
- Products for a place (Phase 3b, C3, `docs/superpowers/specs/2026-11-29-fit-ranking-design.md`): `fitForPlace(plan, itemId, size)` (`plan/fitRanking.ts`) gives a product's status: `fits`, `snug` (fits, but not with `SNUG_MARGIN` = 20 mm more on each side, a margin for errors in the sizes), `unknown` (a side not stated, and it fits with that side at its smallest) or `no` (with `fitsInPlace`'s reason).
  `rankForPlace` orders products by status, then taste score, then price, then id. Two `fitsInPlace` calls per product; 200 products on a plan of 50 items and 20 openings take about 0.4 s.
  `planAround(plan, itemId, reach)` (`plan/planAround.ts`) is the part of the plan that can matter to a product in the place (within `reach` of the stand-in, and in line with its sides out to `MAX_REACH`, where free space is measured); every answer above is the same on it (an equivalence test over the fixtures and `apartment.fixture.ts`).
  The panel judges cards with `placeJudge` (`src/features/catalogue/placeJudge.ts`): every card's group against the neighbourhood, a row's whole status only when the row is rendered, each once per plan version and card size.
  For the catalogue (B8 + C4, `docs/superpowers/specs/2026-11-30-catalogue-ui-design.md`): a stand-in that is not a rectangle gives `fits` only when the product's whole box is free, else `snug` with `corner` (check the corner's side);
  `fitAmount` (room left or overrun, mm), `placeLimits` (the search's `place`), `ghostOf` (the product's box in the place and what it clashes with, by the warnings' rules), `placementFor` (where the item goes on choose: stays when the product stands there with its back where the stand-in's is, else the smallest move `fitsInPlace` gives, never turned, with what it moved away from), `catalogueKindsFor` (`src/domain/catalogue/kinds.ts`). The interface is below (catalogue interface).
- Size as the product (review of 2026-11-22, `src/domain/plan/productSizes.ts`): an item with `sizeFromProduct` is as wide, deep and tall as its product says (`sidesFromProduct`: only sides an item can have;
  a side the product does not state stays the item's own; a height the room is too low for is still applied, and the panel says the item does not fit). `settleProductSizes` brings such items to the product's size and ends the link when the product is gone or has no size; a locked item is left as it is and takes the size when it is unlocked.
  The store runs it (then `settleStacking`) after every change to products, their links or a lock (`withProductSizes` in `planEdits.ts`), and `repairPlan` runs it for plans from storage. `heldSides` are refused by `setItemSize` and
  `setItemFootprint` (notice `size-from-product`), shown read-only in the panel, and the item has no resize handles. `swapProductSides` swaps the product's width and depth. UI: `ProductSizeLink`.
- A product's size from its page (`src/server/products/sizes.ts`, pure, also meant for product feeds): JSON-LD (`width`/`depth`/`height`, `additionalProperty`), then the page's table of characteristics,
  then its description; the first source that gives a side is the whole answer (sources are never mixed), and `findSizes` says which (`sizeSource` in the draft, shown in the product form).
  A side the page is unclear about is left empty: two different values, a range, a value per variant, digits in groups ("1 200"), the package, a part or another state of the product
  (by the label's own row and by the nearest heading above it: `isAboutProduct`), a label that is only a word in a phrase. Three bare numbers are read only with the letters that say which is which.
  Every pattern is bounded and space is made single before matching: `sizes.review.test.ts` holds the wrong readings and the slow pages a review found.
  Tests run on cut-down saved pages in `src/server/products/fixtures` (not formatted by Prettier). A new shop that reads wrongly gets a fixture first.
- Partner links (decision of 2026-11-30, `src/lib/partnerLinks.ts`): a product keeps the shop's own address; where a link is shown it goes through the program of the address's host (`bonami.cz` → Bonami.cz, `bonami.sk` → Bonami.sk...) when `EHUB_DEEPLINKS` has one (`usePartnerLink`, templates through `partnerTemplatesFn`), with `rel="sponsored"` and the mark "Partner link".
- Price comparison (`src/features/products/compare.ts`): a link out to a comparison site's search for the product's name (Heureka for `cs`, Google Shopping for `en`); nothing is fetched.
- Cross-browser: do not put a `Blob` into IndexedDB (Safari refuses in some modes): plan images are stored as bytes plus a media type (`dexieImageStore.ts`).
- 3D: `planScene` (`src/domain/scene/planScene.ts`) turns a plan into prisms (a footprint and two heights): walls cut around openings, floors, railings, columns, glass, furniture.
  The viewer only extrudes them; anything new on the plan gets into 3D by being added to `planScene`, with a test. The model is a view: no editing there.
  Furniture is built by `itemSolids` (`src/domain/scene/itemModels.ts`): a model per catalogue kind (a top on legs, a seat and a back), made of boxes and round pieces to the item's own sizes;
  a kind without a model is its footprint raised. A new catalogue kind that should look like something gets a line in `MODELS` there.
  An item whose product came from the catalogue is shown in its product's look (`itemLook`, `src/domain/scene/productLook.ts`): a colour per palette (`PALETTE_COLORS`) and a finish (`SurfaceFinish`) from the material one sees;
  the domain only names the finish, the viewer turns it into roughness and metalness (`viewer3d/surfaces.ts`). Without those tags the item keeps its own colour; the plan never changes. No shop's own 3D files are used.
- Schema version 7 (accepted by the owner 2026-12-01): a product may carry `palette` and `materials`, the B6 tags of the catalogue product it was chosen from (cards carry them; `productInputOf` copies them).
  A room may carry `budget` (`{ amount, currency }`: minor units, `1 <= amount <= MAX_PRICE`, three capital letters; the room budget D1, owner's answer O9 of 2026-12-02); `setRoomBudget` sets or clears it, also on a locked room, as one undo step.
  Only the 3D view reads them. `updateProduct` drops them when the product's address changes. The sync protocol is 5.
  `PALETTE_IDS` and `MATERIAL_IDS` (`src/domain/taste/styles.ts`) are now part of the plan schema: they change only with a new schema version and a migration (`tagLists.test.ts` checks them against `plan/tagLists.fixture.ts`).
  Released 2026-12-03 (a Neon snapshot first). Rollback after version 7 (owner, 2026-12-03): `wrangler rollback` to the last build before it (`0d5ff1d6`) only when something basic is broken: the site does not load, sign-in does not work, projects do not open or do not save. An older build never overwrites a version 7 project (it shows it as "newer version"): the data stays whole and is only out of reach until the fix. When one feature is broken (the budget, the shopping list, 3D, a panel) and projects still open and save: no rollback; fix forward with an urgent branch from `main`.
- Underlay: the plan document stores only `underlay.imageId`; the image itself lives in an `UnderlayImageStore` (`src/features/editor/underlay/imageStore.ts`):
  the browser database for a project, memory in tests. Image size in pixels comes from the stored image, not from the document.
- Projects (`src/features/projects`): the editor store knows nothing about storage. `ProjectEditor` creates the store from a stored plan, subscribes to it and saves through `createAutosave`.
  Everything that reads IndexedDB is rendered inside `ClientOnly`. Routes: `/editor` (opens the latest project or creates the first), `/projects`, `/projects/$projectId`.
  The account's projects are trusted only once taken in (2026-12-02, `cloud/accountKnown.ts`: `takeInAccount` takes them in again whenever the browser has none, sharing a take-in on its way, also a pull's, which reports it before it sends; at most 15 s; a sign-out meanwhile makes it not count; `pullAccount` is a whole sync, never shared): a screen reads them through `knownProjects` (`knownProjects.ts`: the browser's copies at once when there are some, else after the take-in; `AccountUnreachableError` when there are none and they could not all be had, also when one cannot be read by this app),
  so "no projects", a first project made by `/editor`, "There are no projects yet" in "Put on a plan" and the getting-started counts come only from an account that answered; `projectToOpen` says "not found" only after the take-in. A pull is `done`, `not-sent` (all of the account is here, some of ours not sent) or `offline`.
  A project belongs to the account named by its `SyncState.ownerId`, or to nobody (no state: made before 2026-11-30). Screens take their repository from `useOwnedStorage` (`pending`, `signed-out`: `SignedOutWelcome`, or `ready`),
  which is `ownedRepository(base, states, ownerId)`: it lists and opens only that account's projects (another's reads as not found) and writes the owner state when it creates one.
  Projects of nobody move into an account only through `MoveProjectsDialog` (`useMoveProjects`: `projectsOfNobody`, `claimProjects`, then a push; "Not now" is asked again in the next browser session, `moveAsked.ts`).
  The welcome (`SignedOutWelcome`, `WelcomeSteps`: the six steps as icons) leads to `/account?mode=sign-up&next=<here>` ("Create account"), `/account?next=<here>` and the quiz.
  Signed in with no project, the page shows `FirstProject`; "Getting started" (`GettingStarted`, `useGettingStarted`, pure `gettingStarted.ts`) ticks five steps from what exists (the taste profile; the projects, items and products in the list the page already read)
  and from the account's flags (`GET`/`PUT /api/account/getting-started`, `src/server/account/gettingStarted.ts`: `dismissed`, `choseFromCatalogue`, only ever turned on, in `account_settings`);
  the panel's "Choose" and `/catalog`'s "Put on a plan" set `choseFromCatalogue` (`useMarkChoseFromCatalogue`, fire-and-forget). The list goes when hidden or all five are done; a failed write keeps the page's answer.
  In the editor's header the same list opens from "Getting started 2/5" (`EditorGettingStarted`, `useEditorGettingStarted`, in a `Popover` from `src/components/ui/popover.tsx`): the account's projects are read when the editor opens and again on every open of the list, never on an edit;
  Escape closes it and the focus goes back to the button; hiding the list takes the button away (the focus goes to "All projects"); no button once the list is hidden or all five are done.
  Stored plans always pass through `parsePlan` on the way out; undo history and the selection are not stored.
  Saving rules: `repository.save` is one write and refuses a plan that fails `parsePlan`; `createAutosave` retries a failed save; on leaving the page the unsaved state
  also goes to `localStorage` (`pendingSave.ts`) because an IndexedDB write may not finish; image files are never deleted on the spot (`sweepImages` removes unreferenced ones later).
  A plan from storage or from a file goes through `repairPlan` (`src/domain/plan/repair.ts`) before the editor opens it.
- Cloud projects (Phase 2, `docs/superpowers/specs/2026-11-14-phase-2-projects-in-the-cloud-design.md`): a write names the revision it was made from and is accepted only if that is still current
  (`putProject`, one `UPDATE ... WHERE revision = base`); otherwise "conflict", and nothing is overwritten silently. The server stores only what `parsePlan` accepts. Every query filters by owner.
  In the browser, `createProjectSync` (`src/features/projects/cloud/sync.ts`) keeps the browser database and the account in step: the browser database stays what the editor reads and writes,
  each project has a `SyncState` (table `sync`), and a project changed on both sides becomes a conflict the user settles (take the server's, or keep mine as a copy).
  The sync works through the owned repository: it never sees, sends or fetches a project of nobody or of another account, and never acts on another account's state.
  `removeFromBrowser({ keepUnsent })` takes the account's projects that are in step with the server out of the browser and names the rest (`unsentProjects` names them without removing).
  The browser talks to the store through one server function (`cloud/remote.ts` -> `src/server/projects/api.ts`), which checks the shape of the request and asks `currentUserId()` (`src/server/session.ts`) who is asking.
  Sign-in is Neon's hosted Better Auth (`src/server/auth.ts`): the browser reaches it only through the app's own `/api/auth/*` (a proxy route), so the session cookie is the app's; `currentUserId` asks the service who a cookie belongs to.
  The database is `getDb()` (`src/server/db.ts`): null while `DATABASE_URL` is not set (a Worker secret; locally `.env.preview`, the branch `preview-d1`; production's values only in `.env.production.local`, read by the commands that say so). `NEON_AUTH_URL` is public and lives in `wrangler.jsonc`.
  Plan images travel too (2026-11-15): a plan is sent with its `underlay`; the image file goes first (`cloud/imageSync.ts`, `PUT /api/images/<id>`) and is fetched before a server version is taken in.
  Images are immutable files in Neon object storage (bucket `plan-images`, key `<owner>/<image id>`, Worker secrets `STORAGE_*`); `src/server/images/api.ts` checks owner, origin, type by first bytes, size and a per-account limit.
  Its rules (the design doc lists them): states belong to one account; deletions are told by the server, never inferred from absence; a project open in an editor is not replaced; local writes go through `replaceIfUnchanged`.
- Sync in the interface: `useAccountSync` (projects page: sync on arrival, on focus and when the network returns; status per project, the conflict dialog) and `pushToAccount` (the editor, after every stored save).
  `accountSync` is the one engine per page; an editor marks its project open (`markProjectOpen`) so a sync does not replace it.
- The auth gate (`forwardToAuth`): only the listed endpoints, only requests whose `Origin` is the app's own, small bodies, the service's own cookies only; cookies it sets are rewritten to `Path=/; SameSite=Lax` without a domain; answers are `no-store`.
  Sign-in, sign-up and everything that sends e-mail need a Cloudflare Turnstile token (`x-turnstile-token`, checked by `checkTurnstile` in `src/server/turnstile.ts` when the Worker has `TURNSTILE_SECRET`; the widget is `src/features/account/components/Turnstile.tsx` over `useTurnstile`).
  The confirmation code after a sign-up, or for an unconfirmed account that signs in, is sent by the gate itself: a token is good for one request.
  Every request about an account's projects names the account it is for (`ownerId`); the server answers `other-user` when someone else is signed in. `currentUserId` is null for an unconfirmed address.
  Server code that needs the Workers environment is tested with the stand-in `src/server/cloudflare.stub.ts` (aliased in `vitest.config.ts`).
- Account (`src/features/account`; components in `components/`, one per file, their logic in `use*.ts` hooks beside `session.ts`): `/account` signs in (e-mail and password, or Google: the token Google's trip brings back is exchanged only when the address's `gs` equals the one-use state this tab put in `sessionStorage` on "Continue with Google" in the last ten minutes (`googleSignInState.ts`; without `sessionStorage` the button refuses to start), so a link with someone else's token signs nobody in; security review M2), creates an account (the address is confirmed with a code from an e-mail) and signs out through `/api/auth/*`; `AccountLink` shows who is signed in. Projects need an account; the quiz does not.
  Who is signed in has three answers (`readSession`, `sessionAnswerOf`): a user, nobody (200 without a user, or 401), or unknown (anything else); `fetchSession` remembers the last user in `localStorage` (`rememberedAccount.ts`, `moveinly:account`)
  and answers unknown with it, so an offline person keeps their projects (the server still checks every request). With no account remembered, unknown is `SessionUnknownError`: every query of `SESSION_QUERY_KEY` uses `retrySession` (asked once more), `useSignedInState().isUnknown` and `OwnedStorage` `unknown` say so, and pages show `SessionUnknown` (an error with "Try again"), never the signed-out views (states audit, bug 8). Nobody while an account is remembered means its session ended elsewhere:
  `handleSessionEnded` (`projects/cloud/sessionEnded.ts`, set by `registerSessionEndedHandler`) removes that account's synced projects offline and keeps the unsent ones hidden.
  Signing out (`signOutFlow.ts`, `useSignOut`, `SignOutDialog`): send everything, then, when the account has it all, remove its projects from the browser, forget the account and sign out;
  otherwise nothing is removed until the person answers: "Try again", "Sign out and keep them here" (the unsent stay, the account's and hidden) or "Stay signed in" (nothing changes).
  `/account?mode=sign-up` opens on "Create account" (`accountModeOf`). `/account?next=<path>` goes on to that path once someone is signed in (also through the trip to Google); `safeNextPath` (`nextPath.ts`) accepts only a path of this app, and the page checks it again
  (the root route passes the raw search on). Closing an account follows `closeAccount` (`closeAccount.ts`): everything comes down, and nothing goes while a project in this browser is not in the account (`UnsentProjectsError`, named on the page); then the taste profile, the projects and the account go; a failure stops the rest.
  Browser tests import `test` from `e2e/fixtures.ts`, which answers every `/api/auth/**` request itself (and `/api/taste`, `/api/account/getting-started`): no test may reach the real auth service.
  Nobody is signed in by default; a spec that opens the editor or the projects says `test.use({ account: 'signed-in' })` (Ann, `user-1`, no taste profile). The projects' server function is stood in for too (`e2e/support/accountProjects.ts`):
  every account answers, Ann's holds `test.use({ accountProjects: [...] })` (none by default), and none takes writes, so nothing is sent.
- Taste quiz (Phase 3b, `docs/superpowers/specs/2026-11-24-taste-quiz-design.md`): `src/domain/taste` holds the tags (`styles.ts`: 8 styles, 5 palettes, 10 materials), the quiz (`quiz.ts`: 8 rounds of 4 photos, `QUIZ_VERSION`; alt texts in both languages)
  and `score.ts` (`checkAnswers`: a whole quiz, 1-2 of each round's own photos; `scoreQuiz`: picked / shown per tag, a photo's second style counts half, a material shown once is left out; `leadingStyles`: two, a third at half the first's score or more).
  The photos are static files (`public/quiz/<id>-640.webp` and `-1280.webp`, made by `scripts/quiz-photos.sh`, sources in `public/quiz/SOURCES.md`); a new quiz version keeps the old data while profiles of it exist.
  One row per account in `taste_profiles` (`src/server/taste/store.ts`): the answers and the profile the server worked out from them. The browser reaches it through `/api/taste` (`src/server/taste/api.ts`: GET, PUT `{ answers }`, DELETE;
  `x-owner-id`, the origin check for writes, a body of at most 10 000 bytes; 401/409/503/403/413). UI in `src/features/taste` (`quizRun.ts` is one attempt, pure; `useStyleScreen` decides the view; one component per file).
  Entry points: `StyleSummary` on `/account`, a link on `/projects`, a line on the home page, "Take the style quiz first" on the welcome.
  Signed out the quiz runs to the result too: the answers wait in `sessionStorage` (`pendingTaste.ts`, `moveinly:pending-taste` with `QUIZ_VERSION`); the result's "Create account" and "Sign in" claim them
  with `keep=taste` in the account page's address (kept through Google: `accountPath`), and the account page saves claimed answers of the current quiz at the sign-in (`useAccountSession`), replacing a stored profile; any other sign-in forgets them. A failed save keeps them for that account only: `/style` tries again at every session check (`usePendingTasteRetry`) and says the style is not saved yet.
- Catalogue from partner feeds (Phase 3b, B2, `docs/superpowers/specs/2026-11-27-catalogue-data-design.md`): products of Bonami (CZ, SK), Nejlevnějšínábytek, Kondela (CZ, SK) and Tvojregal in `catalogue_products` (one row per variant, `group_id` joins them; sizes in mm with a source per side, `size_sources`: `feed`, `page`, `text`; prices in minor units; `removed_at` when a product left its feed).
  Pure code in `src/server/catalogue/`: `feedEntries.ts` (saxes, streamed), `googleFeed.ts` and `heurekaFeed.ts` (a feed entry to a `FeedProduct`; a shop that writes sizes as bare numbers has `bareUnit` in `shops.ts`), `kinds.ts` (shop category and name to our item kind; rules are data, one list per tree: Bonami CZ, Bonami SK, Heureka (Nejlevnějšínábytek, Kondela CZ and SK), Tvojregal's own; no kind means not stored, counted as `unmapped`; a name that starts with an accessory word (a headrest, a drawer under a bed) is left out; a bed is for one or two by the mattress size or the words in its name, else by its own width after the sizes (`bedKindBySize`); a new shop or tree gets a cut-down real feed in `fixtures/` and a test of every product's kind first),
  `productSizes.ts` (feed, then page, then description, side by side; beds and tables ordered by `LONG_SIDE`), `productTags.ts` (palette and materials from the feed's colour and material words, B6; legs count only outside soft furniture, boards and veneer are wood only in a wood colour, the main colour and its shade tint the wood, another colour after a slash does not), `store.ts` (upsert, removal only after a whole feed that saw at least half, the page queue, the run log `catalogue_imports`, `databaseSizeMb`), `sizeBounds.ts` (sane bounds per kind: a side out of them is taken as not stated, and the run reports how many products had one), `importShop.ts`. The nightly run prints each shop's result and the database's size in MB.
  `scripts/catalogue/import.ts` (nightly, `.github/workflows/catalogue-import.yml`) and `scripts/catalogue/page-sizes.ts` (missing sizes from Bonami's pages: `bonamiPage.ts`, `robots.ts`, `pageSizes.ts`; only Bonami.cz's pages are read, Bonami.sk takes the sizes of the same product number from them, `pagesOf` in `shops.ts`; one page every 3 s, stops on 403, 429 or a bot check; `CATALOGUE_PAGE_SIZES=off` stops it) run under `tsx` with the secret `CATALOGUE_DATABASE_URL` (the role in `scripts/catalogue/role.sql`) and the feed addresses `FEED_*`.
  Search: `POST /api/catalogue` (`api.ts`, signed in, `x-owner-id`, 60 a minute per account through `CATALOGUE_LIMITER`) runs `searchProducts` (`search.ts`): market (the query's, else the account's choice in `account_settings` through `/api/catalogue/market` (`catalogue_market` is nullable since migration 0004, which added the getting-started flags to the same row), else the visitor's country: SK → `sk`, else `cz`; `countryOf` and `marketOf` in `settings.ts`; a GET of `/api/catalogue/market` also answers `visitorMarket`), kinds, the place's limits in tiers (all limited sides known; some unknown; none known is left out; `outside` gives the products over a limit), price, palette, material, stock, text; sorts `taste`, `price-asc`, `price-desc`, `fit`, `discount`, a keyset cursor per sort; answers carry only what a card shows. The old price (`old_price`, the shop's own "before the sale", `oldPrice` per shop in `shops.ts`) is stored by the import. Sorted by `tasteMatch` (`src/domain/taste/match.ts`, worked out in the same SQL by `tasteSql.ts`: style 0.15, palette and materials 0.425 each; a gap in a feed gives the profile's mean and a product without style scores the neutral style part 0.5, so nothing sorts last for a gap), then price; one result per group; a card carries `matchesStyle` (`matchesStyle` in `match.ts`: the score clearly over the profile's neutral one) for the mark "Matches your style"; `affiliateUrl` from the Worker variable `EHUB_DEEPLINKS` (public, in `wrangler.jsonc`).
  Product details (group 1, `docs/superpowers/specs/2026-11-30-catalogue-page-b-design.md`, migration 0005): `images text[]` (main first, https only, no repeats, at most 8: `galleryOf`), `description` (plain text from HTML, at most 2000 characters cut at a word: `plainDescription`), `params jsonb` (ordered `[name, value]` pairs, at most 40, each side at most 200: `paramsOf`), all in `productDetails.ts`; the readers take the extra pictures from `g:additional_image_link` (Google) or `IMGURL_ALTERNATIVE` (Heureka, split on `;`) and the parameters from Heureka's `PARAM`. `catalogueRow.ts` (`catalogueRowOf`, `feedProductOf`) is the one way from a feed entry to a row.
  Kind facts: `seats`, `seats_source` (`feed` or `size`), `mattress_width` (mm), by `kindFacts.ts` (`seatsOf`: a "počet osob/míst…" parameter of 1–20 wins, else worked out from the size for tables and sofas, never for corner or U sofas; `mattressWidthOf`: from a `160x200` in the name, else the bed's width less the frame, a standard width only); which kind has which filter is `src/domain/catalogue/kindFilters.ts` (`kindFilterFor`; corner and U sofas have none, their seats being only the feed's rare word; the options, `WIDTH_BANDS` up to 800 / 801–1200 / 1201–1600 / over 1600 mm).
  The search takes `minSeats`, `mattressWidth` and `widthBand`; a product with no value does not pass an active one. `GET /api/catalogue/product?id=<id>` (`productApi.ts`, `productDetail.ts`; signed in, `x-owner-id`, `CATALOGUE_LIMITER`; an id that fails `PRODUCT_ID` is 400 before the database, an unknown or removed one 404) answers the product with its pictures, description, parameters, tags, `styleMatch`, and the variants of its group in its market (at most 24, out of stock ones included); the browser parses it with Zod (`productRemote.ts`).
  Before the migration reaches production, `pnpm catalogue:size-estimate` (`sizeEstimate.ts`) says what the database will weigh after the next import; the migration is applied only at 250 MB or less, and only with the owner's "yes".
  Rollout order (the nightly import runs from `main` and writes the new columns, and the search selects them): (1) the size estimate from the branch, (2) a Neon snapshot, (3) `pnpm db:migrate` (`0005`), (4) merge into `main` and deploy, (5) the catalogue import started by hand (`workflow_dispatch`). Until it runs, `images` is empty and the product view shows `imageUrl` alone.
  After every shop the import checks its run against the log (`importHealth.ts`, `importRuns.ts`: failed or unlogged, an error, incomplete, `suspicious`, a drop of over 30% against the previous complete run, two complete runs in a row, started at least 20 hours apart, of a shop of 500+ products with nothing new or changed, `overdue`: a shop whose feed variable is set and whose last complete run started over 48 hours ago), prints a summary per shop (skipped ones too) and fails the job at the end (also when no shop was imported at all: `importJobHealth`), so GitHub e-mails the owner; a database over 300 MB is only a warning (`databaseSizeWarning`, `DATABASE_WARN_AT_MB`: in the summary and a `::warning::` annotation, the job still passes); `Alert`, `sharpDrop` and `healthSummary` are for the other nightly jobs too.
  A shop that really shrank (`suspicious` every night, nothing removed) is settled once by hand: start the workflow with the input `accept_shrink` = `<shop id>[,<shop id>]` (env `CATALOGUE_ACCEPT_SHRINK`, `acceptedShrinks`; an unknown id fails the job); for those shops, in that run only, `finishRun` removes what was not seen and neither `suspicious` nor `drop` is raised. It is an input, not a repository variable, so it never stays on.
  Feed addresses: GitHub Actions variables (`FEED_BONAMI_CZ`, `FEED_BONAMI_SK`, `FEED_NEJLEVNEJSINABYTEK_CZ`) or, when the address carries a key, secrets (`FEED_KONDELA_CZ`, `FEED_KONDELA_SK`, `FEED_TVOJREGAL_SK`).
  Style scores (B6 step 3, `docs/superpowers/specs/2026-11-29-style-scores-design.md`): `catalogue_style_scores` holds 8 raw numbers per (picture, kind, model version) (`picture_key` is the picture's address without its host, written by the import; `STYLE_MODEL` in `styleModel.ts` names CLIP base fp32 at its revision with `@huggingface/transformers` exactly 4.3.2 and the prompts' version), `catalogue_style_stats` each style's mean and spread and the scale `k` per model.
  `runStyleScores` (`styleScores.ts`, pure over its dependencies; queue and statistics in `styleStore.ts`) takes due pairs in random order, fetches pictures two at a time per host with 500 ms between requests (`hostLanes.ts`), skips stain swatches, records a result that is not 8 finite numbers as failed (the statistics and the SQL style part also treat such a stored row as missing, so SQL equals TS), fails a picture again after 1, 2 and 4 days (4 attempts at most), stops at 90 minutes (`STYLE_BUDGET_MS`, inside the job's 110-minute timeout) and recomputes the statistics; `scripts/catalogue/style-scores.ts` wires the real model (`scripts/catalogue/style/scoring.ts`) and reads a picture with `readPictureBody` (content-length first, never past 15 MB). The job prints `healthSummary` and fails (`styleAlerts`, `styleHealth.ts`) when the run throws, or when more pictures failed than were scored and over 50 of them.
  The search reads the statistics row once per request and the style part `0.5 + 0.5 · clamp(k · unit · vector, −1, 1)` is a sum in SQL; without statistics, scores (failed, skipped, none) or a leaning profile it is 0.5. The product view scores the same way and does not send the vector. `style` and `second_style` stay null (no label is shown, owner 2026-11-29).
  Migration 0006 is applied to production, and the workflow `catalogue-style-scores.yml` runs after every nightly import (variable `CATALOGUE_STYLE_SCORES=on`, the `workflow_run` trigger; it ran after the import of 2026-12-02); setting the variable to `off` stops it.
  Rollout order of 0006 (the nightly import runs from `main` and writes `picture_key`; the search and the product view read the style tables): (1) the size estimate from the branch (`pnpm catalogue:size-estimate`, which counts `picture_key` too), (2) a Neon snapshot, (3) `pnpm db:migrate` (`0006`), (4) merge into `main` and deploy, (5) turn the workflow on: `vars.CATALOGUE_STYLE_SCORES=on` and uncomment `workflow_run`.
  A deploy that reaches the database before 0006 keeps the search and the product view working: `readStyleScale` answers null on "undefined table" (SQLSTATE `42P01` only; any other error is passed on), so the style part is neutral and nothing reads the scores or `picture_key`. The import cannot degrade the same way (its upsert writes `picture_key` on every row, and a write that drops the column would leave the products without keys), so only the order above protects it: code that writes `picture_key` must not reach `main` before the migration.
- Catalogue interface (B8, C4; `docs/superpowers/specs/2026-11-30-catalogue-ui-design.md`, code in `src/features/catalogue`): signed in only (signed out: an invitation to `/account?next=<here>`).
  The panel "Find in catalogue" (`CatalogueFinder`, its own chunk: `finderModule.ts` renders it once loaded, without `Suspense`, which would hold it back for 300 ms; `useFinderWarmUp` fetches the chunk, the session and the taste profile while the button is on offer) opens three ways (the item's product block, `K`, the context menu) for one stand-in:
  the place's room on top, whose prices in its header (`MarketLine`), sorts (`fit`; `taste`, the default with a profile; prices), filters as chips (with the stand-in's own filter: seats, a mattress, a width; `kindChoice.ts`), the products grouped by `cardStatus` (fits, snug, size not stated; what does not fit behind a switch), a virtual list from `VIRTUAL_FROM` rows; Escape closes it and the focus goes back to the item.
  A row under the mouse or focused shows the product's ghost at the stand-in's place (`catalogueGhost`, after 100 ms). A click, tap or Enter on a row opens the product view (owner, 2026-11-30; the row says "Enter: details"): `ProductView` (`useProductView`; pictures, variants, facts, description, the action and the shop link) is one component in two places, here a step over the list (`FinderProductStep`, the list `inert` under it; "Back to the list" or Escape returns to the row; the view owns the ghost while it is open). Only "Choose" chooses, never Enter, and it takes the variant shown. "Choose" runs `chooseCatalogueProduct`: the product, its size (`sizeFromProduct`) and a move clear of what is in the way, as one undo step,
  then a message with "Undo" that acts only while that step is the last one (`undoCatalogueChoice`). Without a profile "By taste" is off and `QuizNote` leads to `/style?next=<here>`; the quiz's "Continue" comes back.
  The page `/catalog` (`CatalogScreen`, layout B): a sidebar with the kinds by room (`KindList`, `kindGroups.ts`; each room a disclosure button, only the current kind's room open on a first visit, the rooms a person opened (not those opened for a kind shown) remembered for the tab in `sessionStorage`: `openKindGroups.ts`, `useKindGroups`; the current kind scrolled into the sidebar's view, not the page's: `useCurrentKindInView`) and the filters always open, with the kind's own one, then `MarketLine` (a "Kinds and filters" sheet under 1024 px: `FiltersSheet`); on the right the kind as the heading with the sorts, and a window-virtualised list of `CatalogRow`s that asks for the next page 6 rows from the end (`catalogRows.ts`). Kind, sort, filters and the open product live in the address (`catalogSearch.ts`: a hand-edited value falls back to its default; a kind filter of another kind and a `product` that is not a catalogue id are dropped). A click or Enter on a row opens `ProductSheet` (`?product=<id>`, `useProductSheet`): Back closes it, a pasted link closes in place without leaving the app, and the focus goes back to the row or the heading. The kind tiles are gone;
  "Put on a plan" hands the product to the chosen project's editor through `sessionStorage` (`placeOnPlan.ts`: ten minutes, that project only), where `placeCatalogueProduct` adds an item for it.
  Motion: only `transform` and `opacity`, 150-250 ms (`motion.ts`); rows come in only on the first load of a result; a new sort or filter cross-fades; under reduced motion nothing moves (Playwright runs so).
  Photos sit in a fixed square on a ground colour; the first 6 load at once, the rest lazily. The Performance API marks `catalogue:open` and `catalogue:first-cards` (`timing.ts`) time the panel (measured 2026-11-30 in the roadmap: about 50 ms with an instant answer; CLS under 0.01).
  The country of the prices (owner, 2026-12-01) is chosen only on `/account` (`MarketSetting`, signed in: a fieldset of radios CZ / SK, saved on choice through `PUT /api/catalogue/market`, one save after another and only the latest shown (`saveQueue.ts`), the result in a status line, a failure in an alert keyed by the attempt; unchosen, no radio is checked and a line says "By your location: Czechia", `useMarketSetting`). The catalogue shows one line instead (`MarketLine`: "Prices for Czechia · Change", `marketLine.ts`) linking to `/account?next=<here>&focus=country` (`here` without `product`: `returnAddress.ts`; `next` up to 1000 characters): with `focus=country` (kept through the trip to Google, `accountPath`) the account page does not go on to `next` by itself, it focuses the setting and offers "Back to where you were". A stored choice removes every cached search (`useCatalogueMarket`), so the catalogue asks again in the new market; the shown market is the choice, else the market the server searched, else the visitor's.
- Room budget (D1, variant A; spec `docs/superpowers/specs/2026-12-01-room-budget-d1-design.md`, plan `docs/superpowers/plans/2026-12-02-room-budget-d1.md` with the owner's answers O1-O12): the domain is `plan/roomItems.ts` (`itemsInRoom`: the centre inside the inner contour, else inside the walls; the last drawn room wins; a stacked item counts where the bottom of its stack stands),
  `plan/roomSpending.ts` (`roomSpending`: chosen, bought, to buy per currency, never converted), `plan/roomPlaces.ts` (`roomPlaces`: every item of the room with its role, `place` for an empty stand-in of a catalogue kind that is not locked, and its weight 3 / 2 / 1), `plan/roomBudget.ts` (`chooseSet`: a group knapsack in steps of 100 Kč / 4 EUR, grown so a budget is at most 2 000 steps, prices rounded up; `placesToLeaveOut`)
  and `plan/roomProposal.ts` (`proposeRoomSet`: the set stood together on a copy of the plan through `placementFor`, at most 3 rounds, a pin never replaced but reported as `pinBlocked`; when a round has no set, the round before stands and only its crowded places go without; `picksThatDoNotStand` checks a set changed by hand; `alternativesFor`, "within" by the knapsack's rounded prices). The budget is for what is not chosen yet; chosen products are a separate sum ("Whole room with what is chosen").
  Cards carry the taste number `score` (0-1, two places; null without a profile). `src/features/roomBudget`: `roomCandidates.ts` / `useRoomCandidates` (at most 12 places, two searches each, `price-asc` only without a profile, only the taste sort carries the top price, raised in steps of 10 000 Kč / 400 EUR only when the budget goes above it; a sort keeps its last page while a new answer comes or when it is refused (`mergeAnswers`); statuses by `placeJudge` on the settled plan, one place per frame),
  `roomSolve.ts` (the set is solved again only when `solveKey` changes: the candidates, the places left out, the budget, or "Rebalance the rest" / "Let us choose"; a swap pins and changes nothing else, spec 3C; `budgetInMarket`: a budget in another currency than the market's is not used, the panel says so; `readBudget`), `roomProposalView.ts` (rows, the fixed rows, the meter, one note `too-small` or `over`, `canApply`), `useRoomBudget` and the components.
  The card of a selected room shows "Set a budget" while it has none, else the budget, the sums and "Furnish within a budget" (`RoomBudget.tsx`; also `K` with a room selected and the room's context menu). The panel (`RoomBudgetPanel`, its own chunk through `panelModule.ts`, mounted by `RoomBudgetSlot`) is a `dialog` at the right edge like the finder (one of the two at a time); the slider shows the set as it moves (a deferred value: a solve takes about 75 ms on the large flat, `roomProposal.timing.test.ts`) and writes `room.budget` on its native `change`; the field proposes for what is typed 400 ms after the last key (`TYPING_PAUSE_MS`; meanwhile a place with no pick shows loading, never "Nothing for this place") and writes only when left or on Enter, and nothing is written or used before the market (the currency) is known;
  rows show the set's ghosts faintly (`proposalGhosts`) and the hovered one as `catalogueGhost`; Escape closes the alternatives, then the panel, and the focus goes back to the card. "Apply all" is `applyRoomProposal`: everything checked first, one history step, all or nothing (`locked`, `gone`, `products-full`, `invalid` are named on the rows), then the message "Products added to <room>: N" with "Undo".
- Feedback and the funnel's events, server side (milestone "first users", plan `docs/superpowers/plans/2026-12-03-first-users.md`, Tasks 2-4; the owner's answers in `docs/PLAN.md`, 2026-12-03): tables `feedback` (a message: `owner_id` null for a guest, topic, country and shops for the topic `country` only, the message, the reply address, what was sent with it: page, locale, `viewport_w`/`viewport_h`, `dpr`, build; `screenshot_key`/`screenshot_at`; `done_at`) and `product_events` (account, name, the UTC `day`, unique per account, name and day), migration 0007.
  `src/server/feedback/store.ts` (`saveFeedback`, `listFeedback` newest first, at most 200, by topic, country and `new`/`done`/`all`; `markFeedbackDone` keeps the first date) and `src/server/events/store.ts` (`recordEvent`: the first time only, `returned` and `shop_opened` once a day; `weeklyFunnel`: distinct accounts per name per ISO week in UTC, every week of the asked span, newest first); the names are `EVENT_NAMES` (`events/names.ts`). Retention numbers live beside them: `FEEDBACK_KEPT_DAYS_AFTER_DONE` (365), `SCREENSHOT_KEPT_DAYS` (90), `EVENTS_KEPT_MONTHS` (13).
  `POST /api/feedback` (`feedback/api.ts`, `answerFeedbackRequest`): `multipart/form-data` with `data` (JSON by `feedbackSchema` in `feedback/schema.ts`, pure, for the form too: `feedbackSchemaFor('guest')` also needs the reply address; topics `country`, `kind`, `how`, `bug`, `other`; message 1-4000 characters after trimming; a country is two capitals; an empty field is no field; country and shops are dropped for another topic) and an optional `screenshot`.
  Order of checks: POST, the app's own origin (403 `forbidden`), `FEEDBACK_LIMITER` (5 a minute, keyed by the account, else `cf-connecting-ip`; 429 `slow-down`; a limiter that fails lets it through), a database (503), the body at most 5 MB + 64 KB (413), the data (400 `invalid`), the screenshot (a 0-byte part is none; over 5 MB 413; by first bytes, `sniffImageType`, else 400; `stripMetadata`, else 400), storage when there is a screenshot (503), and last Turnstile for a guest (403 `not-a-person`), so a token is spent only on a message that would be stored.
  The owner is whoever the session says (no `x-owner-id`: the form is for guests too). The screenshot, stripped, goes first to the plan images' storage under `feedback/<message id>`, then the row; a row that cannot be written takes its file away again (503 `unavailable`). After the row, `notify(row)` runs through `waitUntil` and a failure is only logged (201 `{ status: 'ok' }` either way); the route passes a no-op until the mail (Task 6).
  `stripMetadata` (`feedback/stripMetadata.ts`, bytes only, nothing decoded): JPEG drops APP1 (Exif, XMP), APP13 and COM, PNG `tEXt`/`zTXt`/`iTXt`/`eXIf`/`tIME`, WebP `EXIF`/`XMP ` with their `VP8X` flags and a new RIFF size; anything after the image's end goes; a file that cannot be walked is null. `GET /api/feedback/context` gives `{ country }` (Cloudflare's, null for none, `XX` or `T1`; `private, no-store`).
  Rollout: migration 0007 reaches production only after a Neon snapshot, green CI and the owner's "yes" (`pnpm db:migrate:production`); until then a deploy that sends feedback answers 503.
- Plan building has two modes: rooms (rectangle, polygon by points) and free walls and partitions (centre line plus thickness, `src/domain/geometry/freeWall.ts`).
- The editor is desktop and tablet first. No mobile editor in Phase 1.
- Glossary: `Project` (one apartment), `Plan` (2D layout of a project), `Room`, `Wall`, `Opening` (door or window),
  `Item` (a furniture piece placed on the plan, with width/depth/height in mm), `Product` (real store product linked to an Item, Phase 2).

## Planned structure

```
src/
  routes/            # TanStack Router file routes
  features/
    editor/          # plan editor: EditorScreen.tsx composes; theme.ts
                     #   canvas/     Konva, client-only: EditorCanvas.tsx and PlanStage.tsx (markup), shapes/ (one drawn thing per file),
                     #               plain modules over the editor state (picking.ts, placement.ts, gesture*.ts, canvasKeys.ts), use*.ts hooks
                     #   components/ HTML UI over the canvas, one component per file: selection/ (the properties panel), menu/ (context menu),
                     #               underlay/, the overlays and panels
                     #   hooks/      listeners of the whole workspace (shortcuts, undo grouping, drops, item handles, the plan/3D view)
                     #   keyboard/   shortcuts.ts (which key does what; tested) and eventTargets.ts
                     #   state/      Zustand store, one per editor: editorStore.ts assembles the *Slice.ts files; types/ (one file per slice, index.ts re-exports), constants.ts, planEdits.ts
    account/         # sign-in: session.ts (requests), use*.ts hooks, components/ (AccountScreen composes the forms and steps)
    home/            # the home page's stepper: HomeStepper.tsx, StepperToggle.tsx, stepper.ts (pure), useStepper.ts, pictures/ (one per step)
    taste/           # the style quiz: remote.ts (/api/taste), quizRun.ts (one attempt, pure), use*.ts hooks, components/ (StyleScreen composes)
    viewer3d/        # the 3D view: PlanView3D.tsx (react-three-fiber, loaded lazily) composes Model, the meshes and ViewerControls;
                     # geometry.ts (tested), useCameraControls.ts, theme.ts
    products/        # real products: the product form, the item's product block, the shopping list (hooks + one component per file)
    catalogue/       # the catalogue's interface: the panel by an item and the page /catalog (pure modules with tests, use*.ts hooks, components/)
    roomBudget/      # "Furnish within a budget" for a room: candidates, the solved set and its view (pure modules with tests), use*.ts hooks, components/ (RoomBudgetPanel composes)
    projects/        # projects in the browser: repository.ts (interface), dexieRepository.ts, database.ts, dexieImageStore.ts,
                     # autosave.ts, projectFile.ts and importProjectFile.ts (export/import), cloud/ (sync with the account),
                     # use*.ts hooks (useProjectsScreen, useOpenProject, useProjectSaving, useProjectLock), components/ (one per file)
  domain/            # plan document schema, geometry, units, scene/ (the plan as solids): pure TS, no React, no canvas or 3D library
  lib/               # shared utils (i18n, storage helpers)
  server/            # server-side code: projects/store.ts (projects of signed-in users in Postgres; plain functions, tested on PGlite), taste/ (taste profiles), catalogue/ (partner feeds and search), account/ (the getting-started flags), feedback/ (the feedback form's endpoint, store and screenshot cleaning), events/ (the funnel's events), turnstile.ts
  db/                # Drizzle schema (schema.ts); migrations are generated into /drizzle
  components/ui/     # shadcn/ui components
docs/
  PLAN.md            # phases, decisions, open questions
  DESIGN.md          # chosen visual system (Notion style from Refero Styles)
```

Geometry and unit conversion code must be pure functions with unit tests.

## Commands

- Local secrets (owner, 2026-12-03): production's values only in `.env.production.local` (git-ignored, never read by `dev`, `test`, a build or e2e: Vite and wrangler read `.env`, `.env.local` and `.env.<env>` only), and they are passed on purpose to a command that works with production (`db:migrate:production`, a manual catalogue run with `tsx --env-file=.env.production.local`). `.env.preview` holds the branch `preview-d1`. Keep no `.env` with production's values.
- `pnpm dev`: dev server on http://localhost:3000, always against the Neon branch `preview-d1` (`CLOUDFLARE_ENV=preview`: its sign-in and database, no storage), never production; it refuses to start while `.env` holds production secrets that `.env.preview` does not override (`scripts/preview/check-local.ts`, `docs/preview.md`)
- `pnpm build`: production build (`dist/client`, `dist/server`); `pnpm start` serves it locally in the Workers runtime (`vite preview`, port from `PORT`, 3000 by default); beside production secrets in `.env` it serves only a preview build (`CLOUDFLARE_ENV=preview pnpm build`); production's values live in `.env.production.local`, which neither of them reads
- `pnpm run deploy`: builds and publishes to Cloudflare Workers (needs `wrangler login` once).
- `pnpm run deploy:preview`: builds with `CLOUDFLARE_ENV=preview` and publishes only the preview Worker `moveinly-preview` (its own Neon branch `preview-d1`); refuses while `env.preview`'s auth URL is a placeholder or production's. Secrets from the git-ignored `.env.preview` with `scripts/preview/put-secrets.sh`; setting up and resetting the branch: `docs/preview.md`. `pnpm dev` runs locally against the same branch
- `pnpm typecheck`: `tsc --noEmit` (run `pnpm build` or `pnpm dev` once first, it generates `src/paraglide` and `src/routeTree.gen.ts`)
- `pnpm lint`: ESLint. `pnpm format` / `pnpm format:check`: Prettier
- `pnpm test`: Vitest unit tests (`src/**/*.test.ts(x)`). `pnpm test:watch` for watch mode
- `pnpm test:e2e`: Playwright (`e2e/`) in Chromium, Firefox and WebKit (`--project=chromium` runs one; `pnpm exec playwright install` once to get the browsers).
  It starts the dev server itself (or reuses one on port 3000); with `CI=1` it runs against `pnpm start`, so build first.
  `E2E_PORT=3111 CI=1 pnpm test:e2e` runs the CI variant locally while a dev server holds port 3000 (build with `CLOUDFLARE_ENV=preview pnpm build` to run it against the branch; `pnpm build` alone gives a build with no database here)
  `e2e/a11y.spec.ts` runs axe on the home page, the catalogue, the projects, the editor and the quiz: a new screen or state gets a line there
- CI (`.github/workflows/ci.yml`) runs on pushes to `main` and `dev` and on pull requests: one job for format, lint, types and unit tests, and e2e jobs against the production build, one per browser side by side: all three on `main` and when started by hand (the gate before a deploy), Chromium only on `dev` and pull requests

- `pnpm catalogue:import` / `pnpm catalogue:page-sizes`: the catalogue's import and page reading (run by GitHub Actions; locally only against a development branch of the database, with `DATABASE_URL` and `FEED_*` set)
- `pnpm catalogue:size-estimate [--fixtures] [--current-mb=<n>] [--products=<n>]`: what `catalogue_products` will weigh once the import fills the group 1 columns (the feeds `FEED_*`, or the fixtures; with a read-only `DATABASE_URL` it measures the database, else `--current-mb` is needed); prints "under 250 MB: may migrate" or "OVER 250 MB: do not migrate"
- `pnpm catalogue:style-scores`: the nightly style scoring (B6 step 3; GitHub Actions, off until the owner turns it on; locally only against a development branch, with `DATABASE_URL`). `pnpm tsx --env-file=.env.production.local scripts/catalogue/style/scores-demo.ts <e-mail>` repeats the local demonstration of 2026-12-01 (reads the catalogue read-only, scores a sample in PGlite)
- `pnpm catalogue:style-sample` / `catalogue:label` / `catalogue:style-measure` / `catalogue:style-report`: the B6 style measurement (draw the samples into `data/b6/`, the owner's local labelling page on http://127.0.0.1:4317, run the models, write the report in `docs/reviews/`); `catalogue:style-smoke` checks the four model variants
- `pnpm exec tsx scripts/bench/fit-in-place.ts`: times the fit status of 48 catalogue cards for three places on the large test flat, with the free-space search as it was (the test reference) and as it is
- `E2E_PORT=<port> CI=1 pnpm exec playwright test -c scripts/screenshots/playwright.config.ts` (after `pnpm build`): the screenshots of the loading, error and empty states into `docs/reviews/2026-12-03-states/` (not part of the e2e suite)
- `pnpm db:generate`: writes a migration into `drizzle/` after `src/db/schema.ts` changed (no database needed). `pnpm db:migrate`: applies migrations to the database in `DATABASE_URL` (the environment, or a `.env`). `pnpm db:migrate:production`: the same against production, with `DATABASE_URL` from `.env.production.local` (after a Neon snapshot and green CI)

Update this section in the same commit that adds or changes a script.

## Design and UI resources

- **21st.dev**: source of shadcn-style React + Tailwind components. Take a component prompt from there and adapt it to the project theme. Prefer it over writing generic UI from scratch.
- **`docs/DESIGN.md`**: the chosen visual system (Notion style from Refero Styles, https://styles.refero.design). All UI must follow it; its "How moveinly applies it" section wins over the reference part.
  Font: Inter, self-hosted via `@fontsource-variable/inter`; the Latin face is preloaded (`__root.tsx`; Latin Extended too on Czech pages) and `Inter Fallback` in `src/styles.css` (Arial or a metric twin, scaled to Inter) stands in until it comes, so nothing shifts at the swap (`e2e/font-swap.spec.ts` holds it, with the system font made a wide one).
- **`docs/brand/`**: the logo (decision of 2026-12-01) and its rules in `GUIDELINES.md` (colour, clear space, the small cut under 120 px, what not to do). In the app the wordmark is
  `Wordmark` (`src/components/brand/`, paths in `currentColor`, view boxes cropped to the drawing) inside `LogoLink` (in the editor's bar below 1024 px the symbol, `BrandSymbol`); the icons and `site.webmanifest` in `public/` are copies of `docs/brand/symbol/` (except the manifest: `background_color` `#ffffff`, `start_url` `/projects` and `id` `/`, by the owner's request 2026-12-01), named in the root route's head.
- **deck.gallery**: reference for presentation and storytelling quality (pitch deck, landing page narrative), not for app UI.
- Use the `frontend-design` skill for new screens. Avoid default-looking templates.

## Claude Code plugins expected in this project

```
/plugin marketplace add GoogleChrome/modern-web-guidance
/plugin install modern-web-guidance@googlechrome
/plugin install superpowers@claude-plugins-official
/reload-plugins
```

- modern-web-guidance: use current web platform features (Baseline) instead of legacy patterns.
- superpowers: brainstorm -> plan -> TDD -> review workflow. Use it for every feature larger than a small fix.

## Engineering conventions

- Small vertical slices. Each slice ends with working UI, tests for pure logic, and updated docs.
- Tests first for geometry, units, plan document migrations and server functions.
- No `any`. Validate every external input with Zod at the boundary.
- Accessibility and keyboard support are part of "done" for editor tools.
- Conventional Commits. Never commit secrets. `.env.example` stays in sync.
- Git flow: every change gets its own branch from `dev` (`feat/...`, `fix/...`, `chore/...`, `docs/...`).
  Merge the branch into `dev`, then merge `dev` into `main`. Never commit directly to `dev` or `main`.
- Data states (owner, 2026-12-02; audit `docs/reviews/2026-12-02-states-audit.md`): every place that shows data has three distinct states, loading, error and empty, and "empty" only once the data has surely come and is empty (never while loading or while the session is unknown).
  Use the shared components in `src/components/states/`: `LoadingState` around `Skeleton`s in the content's own shape (it shows after 300 ms, no "Loading…" text), `ErrorState` (a plain sentence with `role="alert"` and "Try again"), `EmptyState` (`EmptyMark`, one line, one action). Texts in both locales.
- Do not add a dependency without stating why and what the alternative was.
- Component structure (owner's rule, 2026-11-15): one component per file. A screen file only composes; each form, step or dialog
  (for example `SignInForm`, `ConfirmEmail`, `ResetPassword`) lives in its own file next to it.
  State, effects and calls to the server go into custom hooks (`useSomething.ts`), so a component is mostly markup; pure helpers go into plain modules with tests.
  A file that grows past roughly 200-250 lines, or holds a second component, is split before the change is merged.
  Two files of one folder never differ only by the case of their names (`ItemHandles.tsx` beside `itemHandles.ts`): on macOS they are one name.
