# Catalogue (B8 + C4, part 2): review on the live site

Date: 2026-11-30. Version checked: c0d2f821 (CI #119 main, #120 dev).
Checked by Oleh and by Claude in Chrome under Oleh's account. Nothing was chosen or placed on his plans during the check.

## What works

- `K` on a selected sofa and "Find in catalogue" open the panel; statuses, place limits ("up to 270 cm") and spare centimetres are shown.
- The ghost appears on hover at the real size, against the back edge.
- The list loads more on scroll ("Show what does not fit" grew from 1 to 2).
- Escape closes the panel and focus returns to "Find in catalogue".
- Price sorts work on `/catalog` (`?sort=price-asc` in the URL). "Put on a plan" opens the project picker.
- No console errors.

## How to work through this

- One branch per group below (names suggested), each from `dev`, each merged before the next starts, unless two groups touch different files.
- Items marked **Decision** need 2-3 options with trade-offs and a recommendation first (CLAUDE.md rule). Send them to Oleh and wait; do not build before the answer. Record accepted decisions in `docs/PLAN.md`.
- Push and deploy only after Oleh's "yes".
- Order: 1 → 2 → 3 → 4 → 5 → 6 → 7. Group 0 runs first because it may be a security issue.

---

## 0. Sign-out (branch `fix/sign-out`), first

**Observed.** Oleh signed out, refreshed, and still saw all his projects. In Claude's Chrome check a bit later, `/projects` still showed his address in the header and every card said "In your account".

**Check two separate things:**

1. **Does sign-out really end the session?** The gate rewrites the cookies it sets to `Path=/; SameSite=Lax` without a domain. If the sign-out answer (`Max-Age=0` / expired cookie) is not rewritten the same way, the browser keeps the old cookie and the user stays signed in. Write a test: sign in → sign out → `currentUserId()` is null and `/api/catalogue/market` answers 401. Also an e2e test through `e2e/fixtures.ts`.
2. **What happens to account projects in the browser database after sign-out.** Today they stay in IndexedDB (local-first), so anyone at the same computer sees them. **Decision**, for example:
   - A. Keep them as they are (today's behaviour), only hide the "In your account" label.
   - B. On sign-out, remove projects that are synced to the account from this browser (they are safe on the server); keep local-only projects; warn if something is not synced yet.
   - C. Ask on sign-out: "Remove your projects from this browser?" (default yes), with B's rules.
   Claude's view: C, or B if the dialog feels heavy. Follow the sync rules: never delete a project with unsynced changes without saying so.

---

## 1. Catalogue page layout (branch `feat/catalogue-page-b`)

**1.1 Choosing the kind, like mockup B.** The icon tiles at the top of `/catalog` ("What are you furnishing?", 8 tiles plus "More kinds" with 31) show abstract shapes that read as nothing. Replace them with the layout of mockup **"B · Подбор по месту, страница /catalog"** (artifact https://claude.ai/artifact/Q74kgJeVmocUf7yHmBgFwA, file `project/PageFitList.dc.html`):
- a left sidebar with **Kind** as a text list (group by room if the list is long: Living room, Bedroom, Dining, ...), then the filters always visible: price from/to, colour, material, in stock, country;
- on the right: the kind as the page heading, the sorts next to it, results as rows (picture, name, shop · size, old price if any, price, "Put on a plan", "Shop ↗ · partner link");
- the "Filters" button and the chips move into the sidebar; on narrow screens the sidebar becomes a sheet.
Drop the shape icons on this page. Keep the URL state (`?kind=...&sort=...`).

**1.2 Product detail.** Clicking a card or row does nothing now. Add a product view. **Decision** (where it lives):
- A. A side sheet over `/catalog` with its own URL (`?product=<id>`), so Back closes it and a link opens it.
- B. A separate route `/catalog/$productId`.
- C. A on `/catalog`, plus the same component as a detail step inside the editor panel.
Claude's view: C. Content: all pictures the feed has, full name, shop, variants, sizes (or "Size not stated"), price and the shop's price before the sale, colour and material tags, how it matches the user's style (see 2.2), description if the feed has one, "Put on a plan", "Choose" (in the editor), "Shop ↗ · partner link". Keyboard: Enter on a row opens it, Escape closes it, focus returns to the row.

**1.3 Kind-specific filters.** For a table Oleh wants to pick how many people it seats (looking for 6, sees tables for 2). **Decision** on the data source, then build:
- seats for tables: from a feed parameter if the shop has one (`počet osob`, `počet míst`), otherwise worked out from size (for example about 60 cm of edge per person; a round table by its circumference). Show "Seats 2 / 4 / 6 / 8+";
- the same idea where it helps: sofas by seats, beds by mattress size (90, 140, 160, 180), wardrobes by width.
Pure functions with tests; say how many products get a value from the feed and how many are worked out.

---

## 2. Sorting and kinds (branch `fix/catalogue-kinds-sorting`)

**2.1 Double bed shows single beds.** With a double bed selected, the list also offers single beds. They fit the place, but they are not what the user is replacing. Classify beds by lying width (single up to ~120 cm, double from 140 cm) and by words (`jednolůžko`, `manželská`, `dvoulůžko`, sizes like `160x200`), and filter by the kind of the item on the plan. Same check for other pairs: sofa / sofa bed / corner sofa, dining table / round table, chair / office chair / bar stool. Tests with real titles from the feeds.

**2.2 "By taste" vs "Best fit".**
- Best fit = the closest to the place (least spare room). By taste = the order by Oleh's quiz profile.
- Oleh has taken the quiz, yet in the panel "By taste" came out almost exactly in price order (4,956 → 5,550 → 5,990 → 5,990 → 6,045 ... 8,499). Check that the profile is actually loaded and applied in the panel and on `/catalog`; add a test with a profile that must change the order.
- Show what taste means: a short "Matches your style" mark (or palette / material / style parts) on the products it lifts, and one line under the sorts that explains the two orders (or a tooltip).
- When there is no profile: hint "Take the style quiz" next to "By taste" instead of a silent fallback.

**2.3 Accessories in a kind.** "Opěrka hlavy VERONY" (headrest, 51×20×16 cm) is listed under Sofa. Leave out accessories (`opěrka`, `polštář`, `potah`, `područka`, ...) and/or set a minimum size per kind. Tests.

**2.4 Slovak titles on the CZ market.** Kondela shows "Rozkladacia pohovka, tyrkysová / čierna" on CZ with prices in CZK. Find out whether the CZ feed itself has Slovak titles or the market filter lets SK products through. If it is the feed, report it; do not fix titles by hand.

**2.5 "Size not stated".** Products without sizes show "— × — × — cm" with an empty shape. Show the text "Size not stated" (en/cs) instead.

---

## 3. Choosing a product in the editor (branch `fix/choose-applies-sizes`)

**3.1 Choose must apply the product's sizes.** Now the ghost shows the product's size, but after "Choose" the item keeps its old size until "Size as the product" is ticked again. Choose should set width, depth and height from the product (when known) in the same history step as the link, placed exactly where the ghost was. The ghost and the result must match: test that. Undo returns both the link and the old size. The checkbox stays for unlinking sizes later.

**3.2 "Show what does not fit" / "Hide what does not fit".** The label changes on click. Make it one switch with a fixed label "Show what does not fit (N)" and a pressed state (`aria-pressed` or `role="switch"`), so the screen reader says on/off and the text does not jump.

---

## 4. Shopping list (branch `fix/shopping-list-dialog`)

- The close button scrolls away with the table when the dialog is scrolled sideways, so it looks broken. Put the header (title, close) outside the scrolling area; only the table scrolls, both ways.
- Make the dialog larger: about `min(1100px, 92vw)` wide and up to about 85% of the screen tall.
- Check at 1280, 1024 and tablet width; keyboard: Escape closes, focus returns.

---

## 5. Right panel in the editor (Decision first, then branch `feat/properties-panel`)

After the review the right panel feels overloaded: item fields, shape, colour, position, line-up, product, actions, shopping list, rooms, furniture on the plan, plan image, lock. Before any code, send Oleh 2-3 options with a quick mockup (artifact or screenshots), for example:
- A. Tabs for the selection: Item / Product / Position.
- B. Sections that fold; rarely used fields (Above floor, Free under it, Line up with, Do not warn) under "More".
- C. The right panel holds only the selection; plan-wide things (Rooms, Furniture on the plan, Plan image, Lock, Shopping list) move to the left panel as tabs next to Furniture.
Also list what could be removed entirely and why. Every action must stay reachable by shortcut and the context menu (CLAUDE.md rule).

---

## 6. Small fixes (branch `fix/catalogue-polish`)

From the agent's own list:
- The browser must check the shape of the search answer with Zod (CLAUDE.md: every external input is validated at the boundary). Not optional.
- Screen reader: a row should say it can be chosen with Enter.
- Undo: when the message closes without undoing, say why (live region).
- After closing or choosing, focus returns to the button of the same item, never another item's.

From the review:
- Header: while the session loads, the header shows "Sign in" for a moment. Keep the place empty (or a skeleton) until the session is known.

---

## 7. Later

- **fitsInPlace speed-up** (branch `perf/fits-in-place`): yes, as its own task after the above. Condition: the result is the same. A test compares the old and the new calculation (status and spare mm) on fixture plans and on random plans and items; the old version stays only in the test as a reference. In the PR explain why searching 10 mm from each side is enough, with timings before and after (bed 185 → 72 ms).
- **Discounts**: wait for the check on 2-3 December (does Bonami mark almost everything as a sale all the time). No change to the sort or the crossed-out price before that.
- **Product photos** (not a task): many shop pictures look poor. It is the shops' material, not ours, but picture quality becomes a criterion when choosing the next shops.

## Not issues (left out on purpose)

- All projects are named "My apartment" in the "Put on a plan" dialog: Oleh never renamed them.
