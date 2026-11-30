# Catalogue interface, part 1: server and domain (B8 + C4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Everything the catalogue panel and page need that does not depend on the chosen mockup: the old price, the new search (sorts, filters, place, cursor), the account's market, the rate limit, partner links by the link's host, and the domain functions for statuses, the ghost and the placement.

**Architecture:** The browser works out the place's limits and statuses with pure domain functions (C2/C3); the server filters, sorts and pages in SQL with a keyset cursor per sort. The account's market lives in a new table `account_settings`. The interface (panel, page, motion) is part 2, planned after the owner chooses a mockup.

**Tech Stack:** TypeScript, Zod, Drizzle + PGlite (tests) / Neon, Cloudflare Workers (rate-limiting binding), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-catalogue-ui-design.md`

## Global Constraints

- Page size: `limit` default 24, at most 48. Keyset cursor, never OFFSET.
- Rate limit: binding `CATALOGUE_LIMITER`, 60 requests per 60 s per account; answer `429` with `{ status: 'too-many' }`.
- Market: account's choice, else Slovakia (`SK`) → `sk`, any other country or none → `cz`.
- Old price shown only when lower price holds now and the shop's `oldPrice` setting is `'show'`; the "Discounts" sort exists on the server but no interface shows it before 2026-12-03.
- Partner program by the link's host: `bonami.cz` → `bonami-cz`, `bonami.sk` → `bonami-sk`, `kondela.cz` → `kondela-cz`, `kondela.sk` → `kondela-sk`, `nejlevnejsinabytek.cz` → `nejlevnejsinabytek-cz`, `tvojregal.sk` → `tvojregal-sk` (with or without `www.`). Anything else is not a partner link.
- Corner rule: for a stand-in whose shape is not `rect`, `fits` needs the product's whole rectangle free; otherwise at best `snug` with `corner: true`.
- Placement on choose: move only when the product does not stand at the stand-in's centre; the smallest move; never turn.
- No imports from outside `src/domain` in domain code. All UI copy in both `messages/en.json` and `messages/cs.json`.
- Every migration is generated with `pnpm db:generate`; applying it to Neon (`pnpm db:migrate`) waits for the owner's yes.

## Review Focus

1. A cursor from one sort sent with another sort (or a hand-edited cursor) is refused with `400 invalid`, never a 500 or a wrong page (test in Task 2).
2. Two products with equal sort keys across a page boundary: none is repeated or skipped (test in Task 2).
3. A Google feed whose `g:sale_price` is higher than `g:price` (seen in Bonami.sk: 1125 > 1099) gives no old price (test in Task 1).
4. A link with an uppercase host, a port, a sub-path or `http:` still maps to its program; a look-alike host (`bonami.cz.evil.com`, `notbonami.cz`) does not (test in Task 4).
5. A stand-in already in conflict (overlapping a door before any product) gives the placement's reason from the product, not from the old conflict, and never a move larger than needed (test in Task 6).

---

### Task 1: Old price in the data, and the account settings table

**Files:** Modify `src/db/schema.ts` (column `oldPrice: integer('old_price')` on `catalogue_products`; table `accountSettings`), generate `drizzle/0003_*.sql`; modify `src/server/catalogue/types.ts` (`FeedProduct.oldPrice: number | null`), `googleFeed.ts`, `heurekaFeed.ts`, `store.ts` (`old_price` in `DATA_COLUMNS`, `CatalogueRow`), `shops.ts` (`oldPrice: 'show' | 'hide'`, every shop `'show'`); tests beside each; `scripts/catalogue/role.sql` (grant on nothing new: the import role does not touch `account_settings`).

**Interfaces:**
- Produces: column `old_price` (minor units, nullable); `FeedProduct.oldPrice`; `ShopConfig.oldPrice`; table `account_settings (owner_id text primary key, catalogue_market text not null, updated_at timestamptz not null)`.

- [ ] **Step 1: Failing tests.** `googleFeed.test.ts`: an entry with `g:price 26499.00 CZK`, holding `g:sale_price 20325.00 CZK` → `price 2032500, oldPrice 2649900`; a sale window that has ended → `price 2649900, oldPrice null`; `g:sale_price 1125.00 EUR` over `g:price 1099.00 EUR` → `price 109900, oldPrice null`. `heurekaFeed.test.ts`: the `kondela-sk.xml` fixture item with `ORIGINALPRICE` above `PRICE_VAT` → `oldPrice` that value in minor units; equal or lower or missing → `null`. `store.test.ts`: `upsertProducts` writes and updates `old_price`.
- [ ] **Step 2: Run** `pnpm vitest run src/server/catalogue` — Expected: FAIL.
- [ ] **Step 3: Implement**; `pnpm db:generate` writes the migration (one file: the column and the table).
- [ ] **Step 4: Run** — Expected: PASS. **Step 5: Commit** — `feat(catalogue): the shop's price before a sale, and account settings`

### Task 2: The new search

**Files:** Modify `src/server/catalogue/search.ts`, `search.test.ts` (PGlite).

**Interfaces:**
- Consumes: `old_price` (Task 1).
- Produces:
  - `searchQuerySchema` (strict): `market?: 'cz' | 'sk'`; `kinds: string[]` (1-10); `sort: 'taste' | 'price-asc' | 'price-desc' | 'fit' | 'discount'` (default `'price-asc'`); `place?: { maxWidth?: number; maxDepth?: number; maxHeight?: number }`; `outside: boolean` (default false); `minPrice?`, `maxPrice?`; `palettes: PaletteId[]` (default []); `materials: MaterialId[]` (default []); `inStock: boolean` (default true); `text?`; `limit` (1-48, default 24); `cursor?`.
  - `searchProducts(db, query: SearchQuery & { market: Market }, profile: TasteProfile | null): Promise<{ results: CatalogueCard[]; nextCursor: string | null }>`; throws `SearchRefused('taste-without-profile' | 'bad-cursor')`.
  - `interface CatalogueCard { id; name; shop: ShopId; url; imageUrl: string | null; price; oldPrice: number | null; currency; available: boolean; kind; width; depth; height: number | null; unknownSides: Side[]; tier: 1 | 2 | null; variantCount: number }` (the affiliate link is added by the API).

- [ ] **Step 1: Failing tests** (seed about 12 products across two groups, two shops, both markets):
  - each sort orders as the spec says: `taste` by score desc then price; `price-asc`; `price-desc`; `fit` by tier, then `(maxWidth − width) + (maxDepth − depth)` ascending (a side without a limit counts 0), unknown sides last; `discount` by `(old_price − price) / old_price` desc, none last;
  - walking every page with `limit: 2` returns each group exactly once, in the same order as one page with `limit: 48` (equal keys included);
  - `outside: true` returns exactly the products with a known side over a place limit, and `outside: false` the rest (tiers 1-2 as today);
  - `palettes: ['light-wood']` keeps only that palette (no palette → left out); `materials: ['wood','metal']` keeps a product with either;
  - `inStock: false` also returns unavailable products, `available: false` on them;
  - the group's shown variant follows the sort: cheapest under `price-asc`, dearest under `price-desc`; `variantCount` counts the group;
  - `oldPrice` is null for a shop whose setting is `'hide'` (stub `shops` config in the test) and when `old_price ≤ price`;
  - a cursor made under `price-asc` sent with `fit`, and `"garbage"`, throw `SearchRefused('bad-cursor')`; `sort: 'taste'` with no profile throws `SearchRefused('taste-without-profile')`.
- [ ] **Step 2: Run** `pnpm vitest run src/server/catalogue/search.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** The cursor is `base64(JSON [sort, ...keys, id])`; the sort name in it is checked. The window partition orders by the active sort's keys so the shown variant follows it. Keep `scoreOf` as is.
- [ ] **Step 4: Run** — Expected: PASS. Then `EXPLAIN ANALYZE` each sort against a local copy or a Neon development branch (never the production branch) with the market's largest kind (`sofa`, `cz`); record the plans' times in the ledger and add an index only where a sort scans beyond `(market, kind, available)`; a new index goes into Task 1's migration file only if Task 1 is not yet merged, else into a new one.
- [ ] **Step 5: Commit** — `feat(catalogue): search by sort, place, colour, material and stock, page by page`

### Task 3: The API: market, rate limit, settings

**Files:** Modify `src/server/catalogue/api.ts`, `api.test.ts`, `src/routes/api/catalogue.ts`, `wrangler.jsonc` (`CATALOGUE_LIMITER`, `namespace_id` `"1002"`, `simple: { limit: 60, period: 60 }`); create `src/server/catalogue/settings.ts` (+ test), `src/routes/api/catalogue.market.ts`; modify `src/features/account/closeAccount.ts` (+ test: a `removeSettings` step after `removeTaste`), `accountExport.ts` (+ test: `catalogueMarket`), the account screen hook that builds the steps and the export.

**Interfaces:**
- Consumes: `searchProducts`, `SearchRefused` (Task 2).
- Produces:
  - `marketOf(country: string | null | undefined): Market` (`'SK'` → `'sk'`, else `'cz'`);
  - `getCatalogueMarket(db, ownerId): Promise<Market | null>`, `setCatalogueMarket(db, ownerId, market, now)`, `deleteAccountSettings(db, ownerId)`;
  - `POST /api/catalogue` answers `{ status: 'ok', market, results: Array<CatalogueCard & { affiliateUrl: string }>, nextCursor }`; `400 invalid` for `SearchRefused`; `429 too-many`;
  - `GET|PUT|DELETE /api/catalogue/market` (signed in, `x-owner-id`, origin check on writes like `/api/taste`; PUT body `{ market: 'cz' | 'sk' }`, at most 100 bytes) → `{ status: 'ok', market: Market | null }`.
- [ ] **Step 1: Failing tests:** no `market` in the query → the account's stored market, else the country (`SK` → results of `sk`); the answer names the market used; a limiter that says no → `429`; signed out → `401` (search and settings); a PUT from another origin → `403`; DELETE removes the row; `closeAccount` calls `removeSettings` after `removeTaste` and stops when it rejects; the export carries `catalogueMarket: 'sk' | 'cz' | null`.
- [ ] **Step 2: Run** `pnpm vitest run src/server/catalogue src/features/account` — Expected: FAIL.
- [ ] **Step 3: Implement.** The country comes from `request.cf?.country`, the header `cf-ipcountry` as fallback. The limiter follows `src/server/products/guard.ts` (null in tests).
- [ ] **Step 4: Run** — Expected: PASS. **Step 5: Commit** — `feat(catalogue): market of the account, rate limit, answers for cards`

### Task 4: Partner links by the link's host

**Files:** Create `src/lib/partnerLinks.ts` (+ test); modify `src/server/catalogue/affiliate.ts` (reuse the host map's shop ids); create a server function `partnerTemplatesFn` (`src/server/catalogue/templates.ts`) and the hook `src/features/products/usePartnerLink.ts`; modify `LinkedProduct.tsx` and `ShoppingRow.tsx` (the link goes through `usePartnerLink`, `rel="sponsored noopener noreferrer"` and the mark "Partner link" when it became one); messages `product_partner_link` in both files.

**Interfaces:**
- Produces: `partnerShopOf(url: string): ShopId | null`; `partnerLink(url: string, templates: DeeplinkTemplates): { href: string; partner: boolean }`; `usePartnerLink(url: string | undefined): { href: string; partner: boolean } | null` (templates fetched once per session through TanStack Query, `staleTime: Infinity`).
- [ ] **Step 1: Failing tests:** `https://www.bonami.cz/p/x` → `bonami-cz`; `https://BONAMI.SK:443/p/x` → `bonami-sk`; `http://kondela.cz/a` → `kondela-cz`; `https://bonami.cz.evil.com/` and `https://notbonami.cz/` and `not a url` → null; `partnerLink` with a template wraps `encodeURIComponent(url)`, without one returns the url and `partner: false`. Component tests: a product with a Bonami link shows "Partner link" and the wrapped `href`; an IKEA link shows neither.
- [ ] **Step 2: Run** `pnpm vitest run src/lib src/features/products` — Expected: FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(products): partner links by the link's host, marked wherever shown`

### Task 5: Statuses for a place

**Files:** Modify `src/domain/plan/fitRanking.ts` and its test; create `src/domain/plan/placeLimits.ts` (+ test), `src/domain/catalogue/kinds.ts` (+ test); export from `src/domain/index.ts`.

**Interfaces:**
- Produces:
  - `PlaceFit` gains `corner?: true` on `snug`;
  - `fitAmount(plan, itemId, size: ProductSize): { spare: number } | { over: number } | null` (mm; the smallest spare of the limited sides, or the largest overrun; null when a side is not stated);
  - `placeLimits(plan, itemId): { maxWidth?: number; maxDepth?: number; maxHeight?: number } | null` (from `freeSpaceAround`; `maxHeight` = ceiling − the item's elevation);
  - `catalogueKindsFor(itemKind: string): string[]` (empty when the catalogue has none): `sofa` → `['sofa', 'sofa_bed']`, `sofa_corner` → `['sofa_corner']`, `sofa_u` → `['sofa_u']`, `bed` → `['bed']`, `bed_single` → `['bed_single']`, and every other catalogue kind (the list in `src/server/catalogue/kinds.ts`) to itself.
- [ ] **Step 1: Failing tests:** an L-shaped stand-in whose notch holds a coffee table: a product fitting the L but not the whole rectangle → `{ status: 'snug', corner: true }`; the same product with the table removed → `fits`; a rect stand-in is unchanged (the existing tests still pass). `fitAmount` on the 4 × 3 m room of `fitRanking.test.ts`: width 3990 → `{ spare: 10 }`; 4100 → `{ over: 100 }`. `placeLimits` gives `maxWidth` 4000 for the wall-to-wall stand-in and `maxHeight` 2600. `catalogueKindsFor('generic')` → `[]`; `('sofa')` → `['sofa', 'sofa_bed']`.
- [ ] **Step 2: Run** `pnpm vitest run src/domain` — Expected: FAIL. **Step 3: Implement.** **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(c4): the corner rule, how much room is left, the place's limits`

### Task 6: The ghost and the placement

**Files:** Create `src/domain/plan/ghost.ts` and `src/domain/plan/placement.ts` (+ tests); export from `src/domain/index.ts`; `CLAUDE.md` (one line under "Products for a place"), `docs/plans/2026-11-24-phase-3b-roadmap.md` (B7 done; B8/C4 part 1 status).

**Interfaces:**
- Consumes: `fitsInPlace`, `freeSpaceAround`, `collidingItemIds`, `doorBlockingItemIds`, `windowBlockingItemIds`.
- Produces:
  - `ghostOf(plan, itemId, size: { width: number; depth: number; height?: number }): { footprint: ShapedFootprint; clashes: { walls: boolean; itemIds: string[]; doorIds: string[]; windowIds: string[] } } | null` (rect footprint at the stand-in's rotation; centre from `fitsInPlace` when it fits, else the stand-in's);
  - `placementFor(plan, itemId, size): { centre: Point; moved: number; awayFrom: 'wall' | 'item' | 'door' | 'window' | null } | null` (moved = 0 and `awayFrom` null when the product stands at the stand-in's centre; otherwise the nearest centre `fitsInPlace` gives, never a turn; `awayFrom` is the kind of limit the product broke at the stand-in's centre, preferring door, then window, then item, then wall; null when it does not fit anywhere).
- [ ] **Step 1: Failing tests:** a product that stands at the centre → `moved: 0`; a wider product next to a door swing → moved by exactly the overlap (to the millimetre) away from the door, `awayFrom: 'door'`, rotation unchanged; a stand-in already over the door whose product is narrower and clear of it → `moved: 0`; a product that fits nowhere → null. `ghostOf` for a too-deep product marks the coffee table in `itemIds`; for a fitting one all clash lists are empty.
- [ ] **Step 2: Run** `pnpm vitest run src/domain/plan` — Expected: FAIL. **Step 3: Implement.** **Step 4: Run** — Expected: PASS.
- [ ] **Step 6:** docs; `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test` pass. **Commit** — `feat(c4): the product's ghost on the plan and where it goes when chosen`
