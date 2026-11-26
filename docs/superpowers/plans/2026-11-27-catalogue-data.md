# Catalogue Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Real products from four CZ/SK shops are stored in Neon and refreshed every night. Sizes missing from a feed are read from the product's page. Signed-in people can search the catalogue, sorted by their taste.

**Architecture:**
- Pure code in `src/server/catalogue/` reads feed entries, maps them to our kinds, merges sizes, talks to the store and searches. It is tested on cut-down real feeds and on PGlite.
- Two thin Node scripts in `scripts/catalogue/` wire the network and the database, and GitHub Actions runs them.
- The search is an `/api/catalogue` route in the same style as `/api/taste`.
- The five new item kinds come first, so that products can map to them.

**Tech Stack:** Drizzle + Postgres (Neon; PGlite in tests), `saxes` (accepted), `tsx` to run the scripts (see Global Constraints), Zod, Vitest, GitHub Actions on Node 24.

**Spec:** `docs/superpowers/specs/2026-11-27-catalogue-data-design.md`

## Global Constraints

- Sizes are integer millimetres. Prices are integers in the smallest unit of `CZK` / `EUR`. Floats never reach the database.
- Markets are `cz` and `sk` only. The shops are `bonami-cz`, `bonami-sk`, `nejlevnejsinabytek-cz`, `kondela-cz`, `kondela-sk` and `tvojregal-sk`.
- Descriptions are read during import but **never stored**. A `name` is at most 200 characters.
- A product without a kind is not stored; it is counted as `unmapped`.
- **Available** means it can be ordered. `delivery_days` is null when the feed does not say.
- **Removal** happens only after a shop's feed was read to its end without an error, and only when the run saw at least half of the shop's previously active products.
- **Page reading:**
  - one request every 3 s, at most 1 500 pages a run, its own User-Agent;
  - it keeps to `robots.txt` and stops the run on the first 403, 429 or bot check;
  - `failed` is retried at most 3 times, and `found` is checked again after 30 days;
  - the repository variable `CATALOGUE_PAGE_SIZES=off` stops it.
- **Search:**
  - sign-in is required, with `x-owner-id` as in `/api/taste`;
  - `limit` is at most 50;
  - with size limits there are three tiers (all known and fitting; some needed sides unknown; no needed side known, which is left out);
  - within a tier: taste score, untagged last, then price ascending;
  - one result per `group_id`.
- **Taste score weights** (a starting point): style 0.6, of which the second style counts half; palette 0.2; the best material 0.2.
- **New dependencies:**
  - `saxes`: accepted by the owner;
  - `tsx` as a devDependency, to run the TypeScript scripts with the `#/` alias. It is already in the tree through drizzle-kit and vite. The alternative, Node 24's own type stripping, cannot resolve imports without extensions. **The owner confirms this at the handoff.**
- **Naming:** the server search is `searchProducts`, not `searchCatalogue`, because `src/features/editor/items/catalogue.ts` already exports a `searchCatalogue`. This deviates from the spec's name.
- **Code style:** one responsibility per file, files under about 250 lines, no `any`, Zod at every boundary.

## Review Focus

1. A feed whose download is cut in the middle: nothing is removed, the run is logged with an error, and the products read so far are kept (Task 6 test "a feed cut short removes nothing").
2. Prices written as `1 299,00 CZK`, `1299.00 CZK`, `1299 Kč`, or with a `sale_price`: the exact integer in minor units, and the sale price when there is one (Task 2 test "prices").
3. CDATA and HTML entities in names (`&amp;`, `&#x161;`): plain decoded text (Task 2 test "decodes CDATA and entities").
4. The same product id twice in one feed: one row and no Postgres error. Postgres refuses `ON CONFLICT DO UPDATE` touching a row twice in one statement, so batches are de-duplicated (Task 5 test "the same id twice in a batch").
5. A product whose feed stops giving a size, or whose kind changes, between runs: the row is updated, its page-size row stays, and it is never queued twice (Task 5 test "re-import keeps the page row and queues once").

---

### Task 1: Five new item kinds in the editor

**Files:**
- Modify:
  - `src/features/editor/items/catalogue.ts` (five entries);
  - `messages/en.json` and `messages/cs.json` (five `editor_item_*` keys);
  - `src/domain/scene/itemModels.ts` (`MODELS` lines).
- Test: `src/features/editor/items/catalogue.test.ts`, `src/domain/scene/itemModels.test.ts`

**Interfaces:**
- Produces: the kinds `sideboard`, `pouf`, `bench`, `sofa_bed` and `pendant_lamp`. Task 3 maps products to them.

| kind | category | width × depth × height | shape / elevation | colour | en / cs | keywords | 3D |
|---|---|---|---|---|---|---|---|
| `sideboard` | living | 1600 × 450 × 800 | rect | `#e0cdbf` | Sideboard / Příborník | `buffet credenza komoda skříňka` | `cabinet` |
| `pouf` | living | 450 × 450 × 420 | ellipse | `#d3d4e8` | Pouf / Puf | `ottoman footstool taburet sedák` | none: its round footprint raised is the model |
| `bench` | dining | 1200 × 400 × 450 | rect | `#e0cdbf` | Bench / Lavice | `lavička seat` | `table` (a top on legs) |
| `sofa_bed` | living | 2000 × 950 × 900 | rect | `#fbc1b8` | Sofa bed / Rozkládací pohovka | `sleeper couch gauč sedačka rozkládací` | `sofa` |
| `pendant_lamp` | other | 400 × 400 × 300 | ellipse, `elevation: 1800` | `#f3d691` | Pendant light / Závěsné svítidlo | `lamp light hanging světlo lustr` | none, like `ceiling_lamp` |

- [ ] **Step 1: Write the failing tests**

```ts
// catalogue.test.ts
it('has the kinds the shop catalogue maps to', () => {
  for (const kind of ['sideboard', 'pouf', 'bench', 'sofa_bed', 'pendant_lamp'])
    expect(CATALOGUE.map((entry) => entry.kind)).toContain(kind)
  expect(kinds('příborník')).toContain('sideboard')
  expect(kinds('rozkládací')).toContain('sofa_bed')
  expect(kinds('závěsné')).toContain('pendant_lamp')
})
// itemModels.test.ts
it('builds a sideboard as a cabinet, a sofa bed as a sofa and a bench on legs', () => {
  // itemSolids of each gives more than one solid; a pouf and a pendant light give one (their raised footprint)
})
```

- [ ] **Step 2: Run, expect FAIL**: `pnpm vitest run src/features/editor/items src/domain/scene`
- [ ] **Step 3: Add the entries, messages and `MODELS` lines from the table.** The messages test checks both locales.
- [ ] **Step 4: Run, expect PASS**; then `pnpm test && pnpm typecheck && pnpm lint`.
- [ ] **Step 5: Commit** `feat(editor): sideboard, pouf, bench, sofa bed and pendant light`

### Task 2: Feed entries and the two feed formats

**Files:**
- Create:
  - `src/server/catalogue/feedEntries.ts`: saxes in, plain entries out;
  - `src/server/catalogue/googleFeed.ts`;
  - `src/server/catalogue/heurekaFeed.ts`;
  - `src/server/catalogue/types.ts`;
  - `src/server/catalogue/fixtures/<shop>.xml`.
- Test: `feedEntries.test.ts`, `googleFeed.test.ts`, `heurekaFeed.test.ts`
- `pnpm add saxes`

**Interfaces:**
- Produces:

```ts
// types.ts
export type ShopId = 'bonami-cz' | 'bonami-sk' | 'nejlevnejsinabytek-cz' | 'kondela-cz' | 'kondela-sk' | 'tvojregal-sk'
export type Market = 'cz' | 'sk'
export type Currency = 'CZK' | 'EUR'
/** One feed entry as tag name → its texts, and Heureka's PARAM pairs. */
export interface FeedEntry { fields: Record<string, string[]>; params: Array<{ name: string; value: string }> }
/** A product as any feed gives it, before kind and size rules. */
export interface FeedProduct {
  shopProductId: string
  groupId: string | null
  name: string
  url: string
  imageUrl: string | null
  price: number
  currency: Currency
  orderable: boolean
  deliveryDays: number | null
  category: string
  description: string
  colour: string | null
  materials: string[]
  /** Only what the feed's own size fields say, in mm. `length` is Google's `product_length`. */
  fields: { width?: number; depth?: number; height?: number; length?: number }
}
// feedEntries.ts
export function feedEntryReader(entryTag: 'entry' | 'item' | 'SHOPITEM', onEntry: (entry: FeedEntry) => void): { write(chunk: string): void; close(): void }
// googleFeed.ts
export function productFromGoogle(entry: FeedEntry): FeedProduct | null   // null when id, title, link or price is missing
// heurekaFeed.ts
export function productFromHeureka(entry: FeedEntry, currency: Currency): FeedProduct | null
```

- **Fixtures** are cut from the real feeds: the first entries, at least 10 per shop. They must include:
  - variants of one group;
  - a missing size;
  - a decimal `cm`;
  - Kondela's "Rozměry (ŠxHxV)" description;
  - an entry of a category we do not map.

  They are not formatted by Prettier (add them to `.prettierignore`, as `src/server/products/fixtures` is).
  - Feed addresses: Bonami CZ is `https://www.bonami.cz/feed/google.xml`; the others come from the owner.
  - If an address is still missing when you reach this step, stop and ask. Do not invent a fixture.
- **Google mapping:**
  - `g:id`, `g:title`, `g:link`, `g:image_link`, `g:item_group_id`, `g:product_type`, `g:description`, `g:color`, `g:material`, `g:product_width`, `g:product_height` and `g:product_length`.
  - `g:price` and `g:sale_price` give the price: the sale price when present.
  - `g:availability`: `in_stock`, `preorder` and `backorder` are orderable; `out_of_stock` is not.
- **Heureka mapping:**
  - `ITEM_ID`, `PRODUCTNAME` (else `PRODUCT`), `URL`, `IMGURL`, `ITEMGROUP_ID`, `CATEGORYTEXT`, `DESCRIPTION` and `PRICE_VAT`.
  - `PARAM`: `Šířka`/`Šírka` → width, `Hloubka`/`Hĺbka` → depth, `Výška` → height, `Barva`/`Farba` → colour, `Materiál`/`Material` → materials.
  - `DELIVERY_DATE`: `0` → 0 days; a number → that many days; an ISO date → the days from now; missing → null.
  - Every Heureka item is orderable (its feeds list only what can be ordered).
- **Sizes** are parsed with `millimetres()` from `src/server/products/sizes.ts`.

- [ ] **Step 1: Write the failing tests.** Copy the expected values from the fixtures.
  - `feedEntryReader`:
    - "splits a feed into entries in any chunking": the same entries whether the fixture is written whole or 7 characters at a time;
    - "decodes CDATA and entities".
  - `productFromGoogle`:
    - "reads a Bonami sofa": every field;
    - "prices": `'1299.00 CZK'` → 129900, `'1 299,00 CZK'` → 129900, a `sale_price` wins, `'12.5 EUR'` → 1250;
    - "orderable": per availability value;
    - "a variant keeps its group";
    - "an entry without a price gives null".
  - `productFromHeureka`:
    - "reads a Nejlevnějšínábytek wardrobe with PARAM sizes";
    - "Slovak parameter names" (Tvojregal);
    - "delivery days";
    - "Kondela has no size fields".
- [ ] **Step 2: Run, expect FAIL**: `pnpm vitest run src/server/catalogue`
- [ ] **Step 3: Implement.** `feedEntryReader` wraps `SaxesParser`: it collects the text of each child element under the entry tag (namespaced tags keep their prefix, `g:price`) and Heureka's `PARAM` pairs.
- [ ] **Step 4: Run, expect PASS**; then `pnpm typecheck && pnpm lint`.
- [ ] **Step 5: Commit** `feat(catalogue): read Google and Heureka feed entries`

### Task 3: Kind rules

**Files:**
- Create: `src/server/catalogue/kinds.ts`
- Test: `kinds.test.ts`

**Interfaces:**
- Consumes: `ShopId`, `FeedProduct` (Task 2); the kinds from Task 1.
- Produces:
  - `kindOf(shop: ShopId, category: string, name: string): string | null`;
  - `interface KindRule { category: RegExp; name?: RegExp; kind: string }`;
  - `RULES: Record<ShopId, KindRule[]>`. The first match wins; `bonami-sk` and `kondela-sk` may share their CZ twins' rules with Slovak words added.

- [ ] **Step 1: Write the failing tests** from real category paths and names in the fixtures:
  - "a corner sofa": a name with `rohová` gives `sofa_corner`;
  - "a U sofa": `sofa_u`;
  - "a sofa bed": `rozkládací` gives `sofa_bed`;
  - "a plain sofa", "a bed", "a wardrobe", "a sideboard", "a pendant light", "a dining chair": dining chairs give `chair`;
  - "mattresses and decor give null";
  - "every kind a rule names is in `CATALOGUE`": import `CATALOGUE` from the editor. This is a test-only import, so it does not break the rule that keeps app code out of `src/domain`.
- [ ] **Step 2: Run, expect FAIL**: `pnpm vitest run src/server/catalogue/kinds.test.ts`
- [ ] **Step 3: Write the rules.** Cover the furniture, light and rug categories of each fixture. Leave everything else unmapped.
- [ ] **Step 4: Run, expect PASS**
- [ ] **Step 5: Commit** `feat(catalogue): map shop categories to item kinds`

### Task 4: Sizes from feed, text and page

**Files:**
- Modify: `src/server/products/sizes.ts` (Kondela's line in `sizesFromText`) and `sizes.test.ts`
- Create: `src/server/catalogue/productSizes.ts`
- Test: `productSizes.test.ts`

**Interfaces:**
- Consumes: `FeedProduct` (Task 2).
- Produces:

```ts
export type SizeSource = 'feed' | 'page' | 'text'
export type Side = 'width' | 'depth' | 'height'
export interface CatalogueSizes { width: number | null; depth: number | null; height: number | null; sources: Partial<Record<Side, SizeSource>> }
/** The sides a kind needs: width, depth and height for everything (hanging lights included). */
export function neededSides(kind: string): Side[]
/** Feed fields, then page, then description text, side by side; footprint ordered by the kind. */
export function mergeSizes(kind: string, product: FeedProduct, page: { width?: number; depth?: number; height?: number } | null): CatalogueSizes
export function missingSides(kind: string, sizes: CatalogueSizes): Side[]
```

- **Orientation:**
  - For the kinds in `LONG_SIDE`, the feed's width and length (or width and depth) are two sides in no fixed order. The larger one goes to the side `LONG_SIDE` names.
  - `LONG_SIDE` is a table in `productSizes.ts`: `bed` and `bed_single` → `depth`; `table`, `table_round`, `desk`, `coffee_table` and `rug` → `width`.
  - A test checks that the table agrees with the presets in `CATALOGUE`. The test imports the editor's data only there, so that server code does not pull in the editor's messages.
  - Only when both sides are known.
- Google's `length` is used only for those kinds.

- [ ] **Step 1: Write the failing tests**
  - `sizes.test.ts`: "Kondela's line": `'Rozměry (ŠxHxV): 95x100x81 cm'` → `{ width: 950, depth: 1000, height: 810 }`; also with spaces around `x` and with decimal commas.
  - `productSizes.test.ts`:
    - "a Bonami sofa: width and height from the feed, depth from the page", with sources per side;
    - "the page fills only missing sides";
    - "a bed 96 × 213 from Bonami becomes width 960, depth 2130, and the same when the shop swapped them";
    - "a table 190 × 90 becomes width 1900, depth 900";
    - "length is ignored for a sofa";
    - "Kondela's sizes come from the text";
    - `missingSides`.
- [ ] **Step 2: Run, expect FAIL**: `pnpm vitest run src/server/products/sizes.test.ts src/server/catalogue/productSizes.test.ts`
- [ ] **Step 3: Implement.** The new pattern in `sizes.ts` is bounded, like every other there.
- [ ] **Step 4: Run, expect PASS**, including `sizes.review.test.ts`.
- [ ] **Step 5: Commit** `feat(catalogue): merge sizes from feed, page and text`

### Task 5: Tables and the store

**Files:**
- Modify: `src/db/schema.ts`
- Create: `drizzle/0002_*.sql` (`pnpm db:generate`), `src/server/catalogue/store.ts`
- Test: `store.test.ts` (PGlite, as `src/server/taste/store.test.ts`)

**Interfaces:**
- Consumes: Tasks 2–4.
- Produces:
  - **Tables**, exactly as the spec's "Data" section lists them: `catalogueProducts`, `cataloguePageSizes`, `catalogueImports`.
    - Index `catalogue_products_search_idx` on `(market, kind, available)` where `removed_at is null`, and `catalogue_products_group_idx` on `(group_id)`.
  - `interface CatalogueRow` (one `catalogue_products` row to write: everything but the times).
  - `upsertProducts(db: ProjectsDb, rows: CatalogueRow[], seenAt: Date): Promise<void>`: de-duplicates by `id` (the last wins), then one `INSERT … ON CONFLICT (id) DO UPDATE`. It sets `last_seen_at = seenAt` and clears `removed_at`.
  - `queuePageSizes(db, ids: string[]): Promise<void>`: `INSERT … ON CONFLICT DO NOTHING` with `status 'pending'`.
  - `pageSizesOf(db, ids: string[]): Promise<Map<string, { width?: number; depth?: number; height?: number }>>`: only `found` rows.
  - `finishRun(db, run: { shop: ShopId; startedAt: Date; finishedAt: Date; complete: boolean; counts: ImportCounts; error?: string }): Promise<{ removed: number; suspicious: boolean }>`:
    - it writes `catalogue_imports`;
    - it sets `removed_at` only when `complete`, and `counts.seen * 2 >= active before`.
  - `interface ImportCounts { seen: number; created: number; changed: number; unmapped: number; withoutSize: number }`.
  - `takePending(db, limit: number, now: Date): Promise<Array<{ productId: string; url: string }>>`:
    - picks `pending` rows, then `failed` with `attempts < 3`, then `found` with `fetched_at` older than 30 days, where `next_attempt_at <= now`;
    - available products first, then the kinds `sofa*`, `wardrobe`, `hall_wardrobe`, `bookshelf`, `shelf`, `dresser` and `sideboard`.
  - `recordPage(db, productId, result: { status: 'found' | 'none' | 'failed'; sizes?: …; now: Date })`.

- [ ] **Step 1: Write the failing tests:**
  - "inserts, then updates and marks seen";
  - "the same id twice in a batch";
  - "a full run removes what it did not see";
  - "a run that saw under half removes nothing and is suspicious";
  - "an incomplete run removes nothing";
  - "a product that comes back is no longer removed";
  - "re-import keeps the page row and queues once";
  - "takePending orders and honours attempts and the 30 days";
  - "recordPage found, none, failed with backoff".
- [ ] **Step 2: Run, expect FAIL**: `pnpm vitest run src/server/catalogue/store.test.ts`
- [ ] **Step 3: Add the tables, run `pnpm db:generate`, prettier the `drizzle/meta` files, then implement the store.**
- [ ] **Step 4: Run, expect PASS**; then `pnpm test && pnpm typecheck && pnpm lint`.
- [ ] **Step 5: Commit** `feat(catalogue): catalogue tables and store`

### Task 6: Import one shop, and the nightly workflow

**Files:**
- Create:
  - `src/server/catalogue/shops.ts`;
  - `src/server/catalogue/importShop.ts`;
  - `scripts/catalogue/import.ts`;
  - `.github/workflows/catalogue-import.yml`.
- Modify: `package.json` (`tsx` devDependency, script `catalogue:import`), `.env.example`
- Test: `importShop.test.ts` (PGlite)

**Interfaces:**
- Consumes: Tasks 2–5.
- Produces:

```ts
// shops.ts
export interface Shop { id: ShopId; market: Market; currency: Currency; format: 'google' | 'heureka'; feedEnv: string; pageSizes: boolean }
export const SHOPS: readonly Shop[]   // feedEnv e.g. 'FEED_BONAMI_CZ'; pageSizes true for bonami-cz and bonami-sk only
// importShop.ts
export async function importShop(db: ProjectsDb, shop: Shop, chunks: AsyncIterable<string>, now: () => Date): Promise<{ counts: ImportCounts; removed: number; suspicious: boolean }>
```

- `importShop`:
  - it streams the chunks through `feedEntryReader`;
  - for each entry it parses, finds the kind (none: `unmapped`), merges sizes with the page sizes stored so far, and builds a `CatalogueRow` (the name cut to 200);
  - it writes in batches of 500;
  - it queues ids with `missingSides` when `shop.pageSizes`;
  - in the end it calls `finishRun`.
  - If the stream throws, it calls `finishRun` with `complete: false` and the error, then rethrows.
- The script:
  - it reads `DATABASE_URL` and each shop's feed address from the environment; a shop without an address is skipped and logged;
  - it fetches with `fetch`, `TextDecoderStream` and `importShop`;
  - it prints one line per shop and exits non-zero if any shop failed.
- The workflow:
  - `schedule: cron '0 2 * * *'` plus `workflow_dispatch`;
  - Node 24 and pnpm as in `ci.yml`, then `pnpm catalogue:import`;
  - secrets: `DATABASE_URL` (the catalogue role) and the feed variables.

- [ ] **Step 1: Write the failing tests:**
  - "imports a fixture feed: rows, kinds, unmapped count, queued pages";
  - "a second run of the same feed changes nothing and removes nothing";
  - "a feed cut short removes nothing": the stream throws after half the chunks, so the error is logged and the rows read so far are kept;
  - "uses page sizes already found".
- [ ] **Step 2: Run, expect FAIL**: `pnpm vitest run src/server/catalogue/importShop.test.ts`
- [ ] **Step 3: Implement. Run `pnpm add -D tsx` only after the owner said yes at the handoff.**
- [ ] **Step 4: Run, expect PASS.** Run the script against a local PGlite-free target only if `DATABASE_URL` is a dev branch. Otherwise the tests are the check: never import into the production database from your machine.
- [ ] **Step 5: Commit** `feat(catalogue): nightly feed import`

### Task 7: Sizes from product pages, and their workflow

**Files:**
- Create:
  - `src/server/catalogue/bonamiPage.ts`;
  - `src/server/catalogue/robots.ts`;
  - `src/server/catalogue/pageSizes.ts`;
  - `scripts/catalogue/page-sizes.ts`;
  - `.github/workflows/catalogue-page-sizes.yml`;
  - `src/server/catalogue/fixtures/bonami-page.html` (cut down to the part with `"dimensions"`).
- Test: `bonamiPage.test.ts`, `robots.test.ts`, `pageSizes.test.ts`

**Interfaces:**
- Consumes: `takePending` and `recordPage` (Task 5).
- Produces:

```ts
export function sizesFromBonamiPage(html: string): { width?: number; depth?: number; height?: number } | null  // Šířka, Hloubka, Výška only
export function allowedByRobots(robotsTxt: string, path: string, agent: string): boolean                      // User-agent groups, Allow/Disallow, longest match wins
export const PAGE_AGENT = 'moveinly-catalogue/1.0 (+https://moveinly.moveinly.workers.dev)'
export async function readPageSizes(db: ProjectsDb, deps: { fetchPage(url: string): Promise<{ status: number; html: string }>; robots(origin: string): Promise<string>; wait(ms: number): Promise<void>; now(): Date }, limit: number): Promise<{ read: number; stopped: 'done' | 'refused' }>
```

- `readPageSizes`:
  - it waits 3 000 ms between requests and keeps to robots;
  - a 403, 429, or a page without `"dimensions"` that looks like a bot check (`captcha`, `challenge` in the HTML) stops the run with `'refused'`;
  - other errors are recorded as `failed`.
- The script:
  - it exits at once when `CATALOGUE_PAGE_SIZES` is `off`;
  - otherwise it calls `readPageSizes(db, realDeps, 1500)`.
- The workflow:
  - `schedule: cron '0 6,12,18 * * *'`, plus `workflow_dispatch`;
  - `timeout-minutes: 120`.

- [ ] **Step 1: Write the failing tests:**
  - "reads Šířka, Hloubka and Výška; ignores the base part's depth";
  - "null without dimensions";
  - `robots` cases;
  - "reads a portion with waits between pages";
  - "stops on 429 and records nothing more";
  - "a failed page is retried later";
  - "disallowed by robots is skipped as none".
- [ ] **Step 2: Run, expect FAIL**: `pnpm vitest run src/server/catalogue`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS**
- [ ] **Step 5: Commit** `feat(catalogue): read missing sizes from product pages`

### Task 8: Taste match and the search

**Files:**
- Create: `src/domain/taste/match.ts` (exported through `#/domain`), `src/server/catalogue/search.ts`
- Test: `src/domain/taste/match.test.ts`, `src/server/catalogue/search.test.ts` (PGlite)

**Interfaces:**
- Consumes: `TasteProfile` (`#/domain`); the tables from Task 5.
- Produces:

```ts
// match.ts
export interface ProductTags { style: StyleId | null; secondStyle: StyleId | null; palette: PaletteId | null; materials: MaterialId[] }
export const TASTE_WEIGHTS = { style: 0.6, palette: 0.2, materials: 0.2 } as const
/** 0..1; null when the product has no style tag (it then sorts last). */
export function tasteMatch(profile: TasteProfile, tags: ProductTags): number | null
// search.ts
export const searchQuerySchema: z.ZodType<SearchQuery>   // market, kinds (1..10), maxWidth/maxDepth/maxHeight/minWidth, minPrice/maxPrice, text (≤ 100), limit (1..50, default 20), cursor
export async function searchProducts(db: ProjectsDb, query: SearchQuery, profile: TasteProfile | null): Promise<{ results: SearchResult[]; nextCursor: string | null }>
export interface SearchResult { id; name; shop; market; url; imageUrl; price; currency; deliveryDays; kind; width; depth; height; sizeSources; tags: ProductTags; score: number | null; tier: 1 | 2 | null; unknownSides: Side[]; variants: Array<{ id; width; depth; height; price }> }
```

- **Style score:** `profile.styles[style]` plus half of `profile.styles[secondStyle]`, at most 1.
- **Palette:** `profile.palettes[palette]` (0 when null).
- **Materials:** the best of `profile.materials[m]` (0 when there are none).
- **SQL:** the score is worked out in the query from the profile passed as parameters (a `CASE` per style id). Rows are ranked by the tier when there are size limits, then by score (nulls last), then by price, then by id; one row per `group_id`.
- **Cursor:** an opaque base64 string of the last row's sort key.

- [ ] **Step 1: Write the failing tests:**
  - `match`:
    - "Japandi product for a Japandi profile scores high";
    - "second style counts half";
    - "untagged is null";
    - "no materials gives 0 for that part".
  - `search`:
    - "only the market and orderable, not removed";
    - "size limits: tier 1 before tier 2, products with no needed side left out, a known side over a limit left out";
    - "taste order, untagged last, then price";
    - "without a profile, by price";
    - "one result per group with its variants";
    - "the cursor gives the next page without repeats";
    - "the SQL score equals `tasteMatch` on every row" (it compares `score` with `tasteMatch` for the same tags).
- [ ] **Step 2: Run, expect FAIL**: `pnpm vitest run src/domain/taste/match.test.ts src/server/catalogue/search.test.ts`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS**; then `pnpm test && pnpm typecheck && pnpm lint`.
- [ ] **Step 5: Commit** `feat(catalogue): search with taste order and size tiers`

### Task 9: `/api/catalogue`, the affiliate link, the role, and the documents

**Files:**
- Create:
  - `src/server/catalogue/api.ts`;
  - `src/server/catalogue/affiliate.ts`;
  - `src/routes/api/catalogue.ts`;
  - `scripts/catalogue/role.sql`.
- Modify:
  - `.env.example` and `wrangler.jsonc` (variable names only);
  - `CLAUDE.md` (a Catalogue bullet; the Status line; `catalogue:import` and `catalogue:page-sizes` in Commands; `scripts/` in the structure);
  - `docs/plans/2026-11-24-phase-3b-roadmap.md` (B status);
  - `docs/PLAN.md` (the log line saying B2 is built).
- Test: `api.test.ts`, `affiliate.test.ts`

**Interfaces:**
- Consumes: `searchProducts` and `searchQuerySchema` (Task 8); `getTaste` (`src/server/taste/store.ts`); `readUpTo` (`#/server/images/api`).
- Produces:
  - `affiliateUrl(url: string, shop: ShopId, templates: Partial<Record<ShopId, string>>): string`:
    - it puts `encodeURIComponent(url)` in place of `{url}` in the shop's template;
    - without a template it returns `url` unchanged.
  - Templates come from the Worker variable `EHUB_DEEPLINKS`: JSON mapping a shop to its template. It is checked with Zod; when it is invalid, the result is an empty map, plus a console warning.
  - `answerCatalogueRequest(request: Request, context: { userId: string | null; db: ProjectsDb | null; deeplinks: string | undefined }): Promise<Response>`:
    - it takes POST with a JSON body (at most 4 000 bytes) and checks `x-owner-id`;
    - its answers: 401 signed-out, 409 other-user, 400 invalid, 503 when there is no database, 405 for other methods;
    - every answer is `no-store`;
    - the body is `{ status: 'ok', results, nextCursor }`, each result with `affiliateUrl`.
  - `role.sql`: `CREATE ROLE catalogue_writer`, with `SELECT, INSERT, UPDATE, DELETE` on the three catalogue tables only. The owner runs it in Neon and puts that role's connection string into the Actions secret.

- [ ] **Step 1: Write the failing tests:**
  - "refused without sign-in" and "another account";
  - "invalid body";
  - "searches with the person's taste profile";
  - "builds the affiliate link, and the plain link without a template";
  - "too large a body".
- [ ] **Step 2: Run, expect FAIL**: `pnpm vitest run src/server/catalogue/api.test.ts src/server/catalogue/affiliate.test.ts`
- [ ] **Step 3: Implement, add the route, write `role.sql` and the documents.**
- [ ] **Step 4: Run `pnpm test && pnpm typecheck && pnpm lint && pnpm format:check`; expect PASS**
- [ ] **Step 5: Commit** `feat(catalogue): search API, affiliate links, import role; docs`

## After the plan (owner, not code)

- Run `role.sql` in Neon.
- Set the Actions secrets and variables:
  - `DATABASE_URL`, using the catalogue role;
  - `FEED_*` for each shop;
  - `CATALOGUE_PAGE_SIZES`.
- Set `EHUB_DEEPLINKS` in the Worker.
- Run `pnpm db:migrate`.
- Start the import workflow by hand once.
