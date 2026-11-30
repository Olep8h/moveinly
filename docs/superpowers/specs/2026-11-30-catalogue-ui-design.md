# The catalogue in the editor and on its own page (B8 + C4)

Date: 2026-11-30. Roadmap: B8 and C4 in `docs/plans/2026-11-24-phase-3b-roadmap.md`. Builds on the catalogue data and search (B2,
`docs/superpowers/specs/2026-11-27-catalogue-data-design.md`), free space and "does it fit" (C1-C2, `2026-11-25-free-space-design.md`),
fit statuses (C3, `2026-11-29-fit-ranking-design.md`) and the taste tags (B6, `2026-11-27-product-style-tags-design.md`, `2026-11-29-style-scores-design.md`).
Brief and answers: the owner, 2026-11-30.

## Intent

A person selects a stand-in on the plan (a sofa, 220 × 95) and presses "Find in catalogue". They see real products from our catalogue
and, for each, whether it fits that place, fits only just, or does not fit. They pick one and it becomes the plan's product with its link,
price and sizes, exactly like a product added by link. A second way in is the page `/catalog`: browsing without a plan, and putting a product on a plan from there.

The feeling to give: "this app knows my flat". No shop can filter what fits against a 220 cm wall without blocking the door.
This is also where partner commission comes from (decision 111), so the way from "this fits" to the shop must be short.

## Goals, non-goals, anti-goals

- Goals: the editor panel first (it is what sets us apart), then `/catalog` on the same components; fit statuses, a ghost of the product on the plan, one-step undo of a choice.
- Non-goals (first version): access without signing in, a shop filter, products' 3D models, a whole room within a budget (D), weighing taste against price beyond "equal taste, cheaper first", a variant picker.
- Anti-goals: saying "fits" for something that does not (the rule of C2); a catalogue that makes the editor slower to load; motion that blinks or stalls when filters change quickly; a discount shown as our claim.

## Decided by the owner (2026-11-30)

1. **Signed in only.** B2's "catalogue behind sign-in" stands; the decision of 2026-11-29 "visible to everyone" is about countries, not about people without an account.
   Signed out, the panel and the page show an invitation (one line of what it gives, a sign-in button); after signing in the person comes back to the same place (`/account?next=`).
   The server answers only signed-in people, with a rate limit per account.
2. **Two places:** a panel in the editor and the page `/catalog`. The panel is built first.
3. **Sorts:** "By taste" (default; equal taste, cheaper first); "Price ↑"; "Price ↓"; "Best fit" (least free space left to the place's limits; panel only);
   "Discounts" (see 6).
4. **Filters:** price range, colour (palette) and material from the B6 tags, "in stock only". No shop filter.
5. **Not fitting** products are hidden by default; the switch "Show what does not fit" shows them. Statuses: "fits", "snug" (less spare than the C3 margin), "does not fit".
6. **Discounts:** the old price is stored and shown struck through, labelled **"the shop's price before the sale"** (the shop's statement, not ours; the EU Omnibus directive regulates discounts).
   The "Discounts" sort is built but **not shown in the interface before 2026-12-03**: during Black Friday it would put all of Bonami on top.
   On 2-3 December the data is checked again: if a shop marks more than about 80 % of its products as discounted permanently, the sort is removed and that shop's struck-through price is not shown.
   Data on 2026-11-30: Bonami CZ/SK (about two thirds of the catalogue) give `g:sale_price` below `g:price` for 97 % of a 12 191-product sample, nearly all with sales ending 2026-12-01;
   Kondela SK gives `ORIGINALPRICE` for part of its products (16 of 27 in the fixture); Nejlevnějšínábytek, Kondela CZ and Tvojregal give no old price.
7. **In stock only:** on by default; switched off, products not in stock are shown too, marked "not in stock". (Today the search always leaves them out: about 8 800 at Bonami; the other shops list only stocked products.)
8. **Countries:** the market (CZ or SK) comes from the visitor's country (Cloudflare: Slovakia → SK, anything else → CZ) until the person chooses with the switch;
   the choice is **stored in the account** (so it follows them to another device). Under the list: "Delivery only to Czechia and Slovakia". Prices in the shop's currency (CZK or EUR), never converted.
9. **Signed in, no quiz:** "By taste" is visible but disabled, with a hint. The default is then "Best fit" in the panel and "Price ↑" on the page.
   Above the list, an unobtrusive note "Take the quiz in 2 minutes and we will sort by your taste" links to the quiz; afterwards the person comes back and the sort switches to "By taste".
10. **Corner, U-shaped and round stand-ins** (the open question of C3): a product "fits" only when its whole bounding rectangle is free; otherwise at best "snug", marked "check which side the corner is on". The ghost is a rectangle.
11. **Motion: Motion (`motion/react`)**, loaded through `LazyMotion` with the `domAnimation` feature set, and only in the catalogue's chunk. (View Transitions are fragile with a virtual list and fast filter changes; our own FLIP code is lines to maintain.)
12. **TanStack Virtual** (about 5 kB, the same stack): on `/catalog` always, in the panel when the list holds more than about 60 cards.
13. **Rate limit:** the Workers rate-limiting binding. It works on our plan: `LOOKUP_LIMITER` (`wrangler.jsonc`) already runs in production. (Fallback, not needed: a counter in Postgres written once a minute.)
14. **Mockups first:** 2-3 live mockups of the panel and the page, the owner chooses the direction, then code. In the system of `docs/DESIGN.md` ("How moveinly applies it" wins); "catchy" means large photos, clean type and live motion, not bright colours.

## Constraints

- Cloudflare Workers free plan: 10 ms of CPU per request (waiting for the database does not count). Search answers stay within it.
- Speed targets: panel open to first cards under 300 ms on a warm cache; INP under 200 ms; CLS under 0.1.
- Motion: only `transform` and `opacity`, 150-250 ms, one set of curves from theme tokens, everything off under `prefers-reduced-motion`. e2e runs with reduced motion.
- Accessibility: everything by keyboard; statuses never by colour alone (text and icon); results announced to screen readers; focus returns to the item when the panel closes.
- Copy in `messages/en.json` and `messages/cs.json`. One component per file, logic in hooks and pure modules (`CLAUDE.md`).
- Every action on the selection three ways: the properties panel, a key, the context menu.

## Approaches

The whole was considered three ways:

- **A. Server pages, client statuses (chosen).** The browser works out the place's limits (C2 `freeSpaceAround`), sends them with the query; the server filters and sorts in SQL
  and pages with a keyset cursor; the browser gives each result its exact status with `fitForPlace` (C3) and draws the ghost. Cheap on the server, exact in the browser, no plan sent anywhere.
- B. Send the plan to the server and let it judge fit. One source of truth, but plans are private (local-first), large, and judging 24 products by C2 in a Worker risks the 10 ms.
- C. Fetch a large candidate set (hundreds) and sort everything in the browser. Simple sorting, but slow on phones and wasteful of the database; pages and cursors exist already.

For motion, Motion was chosen over View Transitions and plain CSS with our own FLIP (decision 11).

## Design

### Server: search (`src/server/catalogue/search.ts`, `api.ts`)

- **Query** (Zod, strict): `market` optional (missing → the account's choice → the visitor's country); `kinds`; `sort`: `taste` | `price-asc` | `price-desc` | `fit` | `discount`;
  `place` optional `{ maxWidth, maxDepth, maxHeight }` (from C2), `outside` (false: products within the limits, tiers 1-2 as today; true: the products that break a limit, the "does not fit" list);
  `minPrice`, `maxPrice`, `palettes[]`, `materials[]` (a product without the tag does not pass an active filter), `inStock` (default true), `text`, `limit` (default 24, at most 48), `cursor`.
- **Keyset cursor per sort:** the cursor carries the sort's own keys plus `id` (no OFFSET). `fit` orders by tier, then the spare `(maxWidth − width) + (maxDepth − depth)` (a side without a limit counts 0), unknown sides last.
  `discount` orders by `(old_price − price) / old_price` descending, products without one last. `taste` without a profile is refused (`400`), the browser never sends it.
- **Answer:** only what a card needs: `id`, `name`, `shop`, `imageUrl`, `price`, `oldPrice` (null when hidden for that shop, decision 6), `currency`, `available`, `kind`, `width`, `depth`, `height`,
  `unknownSides`, `tier`, `variantCount`, `affiliateUrl`, `url`; plus `market` (the one used) and `nextCursor`. No tags, no score.
- **Rate limit:** a new binding `CATALOGUE_LIMITER` keyed by the account, 60 requests a minute (`429 too-many`).
- **Indexes:** checked with `EXPLAIN ANALYZE` on the real catalogue for each sort with and without place limits; added where a plan scans more than the market's kind.
- **Old price:** a column `old_price` (minor units, nullable) on `catalogue_products`, filled by the import: Google feeds give `g:price` when a holding `g:sale_price` is lower;
  Heureka feeds give `ORIGINALPRICE` when it is higher than `PRICE_VAT`. Anything else: null. `shops.ts` gets `oldPrice: 'show' | 'hide'` per shop (all `show` until the check of 6).
- **Market of the account:** a table `account_settings` (`owner_id` primary key, `catalogue_market`, `updated_at`), read with the search, written by `PUT /api/catalogue/market`.
  It is part of the account's data: included in the export and removed when the account closes (`closeAccount`). The visitor's country comes from `request.cf.country`.

### Domain (`src/domain/plan`)

- `fitForPlace` (C3) gains decision 10: for a stand-in whose shape is not `rect`, "fits" also requires the product's whole rectangle to fit (`fitsInPlace` against the stand-in as a rectangle);
  when only the stand-in's own shape fits, the status is `snug` with `corner: true`.
- `fitAmount(plan, itemId, size)`: the spare in millimetres for "snug +3 cm" (the smallest spare of the limited sides) and the overrun for "does not fit −12 cm" (the largest), from `freeSpaceAround` and the room's height.
- `ghostOf(plan, itemId, size)`: the product's footprint where it would stand (the centre `fitsInPlace` gives, or the stand-in's centre when it does not fit) and the ids of the walls, doors, windows and items it would clash with,
  worked out by the existing rules (`collidingItemIds`, `doorBlockingItemIds`, `windowBlockingItemIds`) on a copy of the plan with the stand-in at the product's size.
- `placeLimits(plan, itemId)`: the query's `place` from `freeSpaceAround` (and the room's height).

### Panel in the editor (`src/features/catalogue`, lazily loaded)

- **Way in:** "Find in catalogue" in `NoProduct` beside "Add by link" and "Choose from the list"; the key `K`; the context menu (`SelectionMenu`). Only for an item.
- **Panel** slides in from the right over the canvas. Top: the kind and the place ("Sofa · 220 × 95 cm · free up to 240 cm"), sort, filters, the country switch.
  List of cards: large photo, name, shop, price (old price struck through with its label), size, status with icon and amount ("fits", "snug +3 cm", "does not fit −12 cm", "check which side the corner is on"), "partner link".
  Under the list: "Delivery only to Czechia and Slovakia". Not fitting products come as a second list under the switch.
- **Ghost:** hover or focus on a card (after about 100 ms) draws the product on the plan at its real size in the stand-in's place: an outline with a light fill, conflicts marked on the walls, doors and windows concerned.
  It is a Konva layer that does not listen; it goes away when the card loses hover and focus.
- **Choose:** one undo step: the product is added to the plan (schema v5 `products`: name, `url`, shop, price, currency, image, sizes), linked to the item, and the item takes the product's size (`sizeFromProduct` on).
  The existing `ProductSizeLink` lets the person go back to the stand-in's size. The panel closes, focus returns to the item.
- **Open in shop:** the partner link (chosen by the link's host), `target="_blank"`, `rel="sponsored noopener noreferrer"`.
- **Keyboard:** arrows move between cards (roving focus), Enter chooses, Esc closes; results changes are announced in a live region ("24 products, 18 fit").

### Motion

- Theme tokens in `src/styles.css`: durations (150, 200, 250 ms) and two curves (enter, move); Motion reads the same values from one module.
- The panel slides in; cards appear one after another with a short stagger; skeletons while loading.
- Changing a sort or filter: the list rearranges (`layout`), the previous result stays until the new one arrives (`placeholderData`), no blank frame.
- Statuses and prices cross-fade when they change.
- **The "wow" moment:** on choose, the card's photo flies from the card to the stand-in's place on the screen (a DOM overlay positioned from the canvas transform),
  then the outline changes from the stand-in's size to the product's, and the plan takes the new size underneath. Under reduced motion all of it is instant.
- `MotionConfig reducedMotion="user"`; nothing animates `width`, `height` or `top`/`left`.

### Page `/catalog`

- A grid of cards (virtual), filters at the side on wide screens and on top on narrow ones: kind, price, colour, material, in stock, country. Sorts without "Best fit".
- Filters and sort live in the URL (TanStack Router search params, validated with Zod), so a link can be shared and Back works.
- **Put on a plan:** a dialog lists the projects in this browser and "New project"; the editor of the chosen project opens and creates an item of the product's kind with the product's size where it can be seen
  (as new items land today), with the product already linked, in one undo step. The product travels to the editor through `sessionStorage` (one key, read once).

### States

- Signed out: the invitation (decision 1). Signed in without a profile: decision 9 (`/style?next=` is added to the quiz, through `safeNextPath`).
- Loading: skeleton cards of the final size. Nothing found: a sentence and a button to loosen the last filter. Server unavailable or rate limited: a quiet line with "Try again".

### Speed

- TanStack Query: the key is every parameter; `placeholderData` keeps the previous result; the next page is fetched when the list nears its end.
- Filters and the price slider wait 250 ms before asking.
- Statuses and the ghost are worked out in the browser by pure functions, no extra requests; `placeLimits` once per open panel.
- Images: the shop's address (a smaller size where the shop offers one), `loading="lazy"` and `decoding="async"` except the first 4-6, a fixed aspect ratio and a placeholder background.
- The catalogue (components, Motion, TanStack Virtual) is its own chunk loaded on first use; the editor's chunk does not grow.

## My calls (the owner may correct them)

- The "does not fit" list is a second query (`outside: true`) under the first, so both stay sorted and paged and statuses never interleave.
- "Best fit" spare is width plus depth only (height is checked, not ranked).
- Choosing a product also applies its size (the flight shows the outline turning into the real size); one Undo restores the stand-in.
- A group of variants shows its best variant and "N variants"; no variant picker in the first version.
- `K` opens the panel (free; B stays the product form).
- Page size 24; at most 48.
- **Choosing may move the item** (see the owner's answer below): only when the product does not stand at the stand-in's centre, by the smallest distance, never turned; the flight lands where the item ends up.
  A product chosen with "unknown" or "does not fit" keeps the stand-in's centre.
- **"Unknown" stays its own status** (C3: a side the shop does not state), shown as "size not stated: check the depth" with its own icon, after "snug" in "Best fit", and counted apart in the announcement
  ("24 products: 15 fit, 3 snug, 6 without a depth"). It is not hidden: tier 2 is a large share of the catalogue.
- **When the browser is stricter than the server** (door swings, sliding, the corner rule), a product of the first list that the browser judges "does not fit" is hidden while the switch is off;
  with the switch on, such products head the "does not fit" list, before the server's `outside` pages. When a page leaves fewer than 8 visible cards, the next page is fetched at once.
- **Which kinds a stand-in searches:** a small mapping module (item kind → catalogue kinds), for example a sofa searches sofas and sofa beds, a corner sofa corner sofas.
  For a kind the catalogue does not cover, the button is disabled with "Nothing of this kind in the catalogue yet", and `K` and the menu say the same through the notice.
- **An item that already has a product:** "Find in catalogue" is offered in its product block too ("Find another in the catalogue"); choosing links the new product to this item only, as `setItemProduct` does today;
  other items sharing the old product keep it.
- **The best variant of a group follows the active sort** (within the place's tier first): the cheapest under "Price ↑", the dearest under "Price ↓", the best fitting under "Best fit".

## Left to the builder

- The exact Zod shapes, file split and hook names; the SQL of each sort; the index choice after `EXPLAIN`.
- The ghost's drawing details within `src/features/editor/theme.ts`.
- How the fly overlay finds the screen position (the canvas's scale and offset are in the editor store).

## Tests

- Unit: statuses with amounts and the corner rule; `placeLimits`; `ghostOf` conflicts; sorts' cursors; search params from the URL; market from the country; the no-quiz defaults.
- Server (PGlite): every sort and filter with the cursor across pages; `outside`; in stock; old price per shop setting; signed out `401`; rate limit `429`; `account_settings` read and write, export and closing.
- Import: old price from the Google and Heureka fixtures.
- e2e (`e2e/fixtures.ts`, no real auth): find in catalogue, see statuses, hover and see the ghost, choose, Undo; a guest sees the invitation; switching the country. Reduced motion on.

## Out of scope

Access without sign-in, a shop filter, products' 3D models, a room within a budget (D), weighting taste against price, a variant picker.

## Answered by the owner after the review (2026-11-30)

- **The plan product keeps the shop's own address**; the partner link is built whenever the link is shown (catalogue card, the item's product block, the shopping list).
  The program is chosen by the link's host: `bonami.cz` through the Bonami.cz program, `bonami.sk` through Bonami.sk, the same for Kondela (`kondela.cz`, `kondela.sk`), Nejlevnějšínábytek and Tvojregal; otherwise the commission is not counted.
  Every link that became a partner link is marked "partner link", products the person added by hand included. The templates (`EHUB_DEEPLINKS`) are public and reach the browser with the page.
- **Dark theme:** mockups in both themes; the catalogue's code in the light theme only. A dark theme for the whole app is a separate task later.
- **Moving the item on choose** (replaces "My calls: choosing moves the item"): the item is moved **only when the product does not stand where the stand-in is** (resized around the stand-in's centre, by the C2 rules);
  then by the **smallest distance** that makes it stand, **never turned**. A short message says what happened, for example "Moved 12 cm away from the door", with an "Undo" button (the same single undo step).
