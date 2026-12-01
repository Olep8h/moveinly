# Catalogue page B, the product view, filters by kind Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- `/catalog` uses layout B: a sidebar with kinds and filters, rows on the right.
- One product view serves two places: a side sheet on `/catalog` and a step in the editor's panel.
- Tables and sofas can be filtered by seats, beds by mattress width and wardrobes by width.

**Architecture:**
- One migration adds the product's gallery, description, parameters and its kind facts (`seats`, `seats_source`, `mattress_width`) to `catalogue_products`.
- The nightly import fills these columns through pure functions. A script estimates the database's size before anyone migrates production.
- The search gets three optional filters. A new `GET /api/catalogue/product` returns one product with the variants of its group.
- The browser has one `ProductView` (with its own hook). It is wrapped once as a sheet that lives in the page's address and once as a step inside the panel.

**Tech Stack:** TanStack Start / Router / Query, React, Tailwind v4 + shadcn/ui (`radix-ui`), Motion (`motion/react`), TanStack Virtual, Drizzle + PGlite tests, Zod 4, Paraglide, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-catalogue-page-b-design.md`. The owner approved it with two changes, already written into it:
- a click or Enter on a row opens the view, in both places;
- sofa seats are worked out from the width.

Leave out these parts of the spec:
- "Sizes in bounds" is already built (`src/server/catalogue/sizeBounds.ts`).
- The `account_settings` columns are already built (`drizzle/0004`).

Also read:
- `docs/reviews/2026-11-30-catalogue-review.md`, group 1;
- `docs/DESIGN.md`;
- `docs/PLAN.md`, decisions of 2026-11-30 and 2026-12-01.

The mockup is artifact https://claude.ai/artifact/Q74kgJeVmocUf7yHmBgFwA, file `project/PageFitList.dc.html`. Use only its layout: where it and the spec differ, the spec wins.

## Global Constraints

- **Git:** branch `feat/catalogue-page-b` from `dev`. Use Conventional Commits, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Dependencies:** no new ones. The side sheet is shadcn's `sheet` component, generated over `radix-ui`, which is already installed.
- **Messages:** every new message key goes into `messages/en.json` and `messages/cs.json` (a unit test checks this).
- **Components:**
  - one component per file;
  - state and server calls go in `use*.ts` hooks;
  - pure helpers go in plain modules with tests;
  - a file over about 220 lines is split.
- **Motion:**
  - only `transform` and `opacity`, timings from `src/features/catalogue/motion.ts`;
  - under reduced motion nothing moves (the sheet uses `motion-reduce:animate-none`).
- **Units:** sizes are stored and sent in integer mm (`mattress_width` too). Centimetres appear only in the address and on screen.
- **Validation:** every external input is checked with Zod at the boundary:
  - the endpoint's `id`;
  - the browser's parse of the answer;
  - the address (`catalogSearchSchema`).
- **Migration:**
  - generate it with `pnpm db:generate`;
  - the implementer never applies it to a real database (production or a Neon branch);
  - production is migrated only after the owner's "yes", and only if Task 2's estimate is at most 250 MB.
- **Caps (spec):**
  - images: at most 8, https only;
  - description: plain text, at most 2000 characters, cut at a word;
  - params: at most 40 pairs, each name and value at most 200 characters.
- **Keyboard:**
  - a click or Enter on a row opens the view; only the "Choose" button chooses;
  - the row's description is "Enter: details";
  - Escape closes the view and the focus goes back to the row.
- **Design:** `docs/DESIGN.md` wins over the mockup.

## Review Focus

1. **A stale or hand-edited `?product=`** (removed, unknown, garbage) shows a quiet "no longer in the catalogue" message in the sheet, never an error page. A bad id never reaches the database. Pinned in Task 4 (400 and 404) and Task 6 (e2e).
2. **A sheet opened from a pasted link** closes without leaving the app: there is no `history.back()` out of `/catalog`, and the focus goes to the page heading. Pinned in Task 6.
3. **A variant chosen in the view:** "Choose" or "Put on a plan" takes the shown variant (its size and its ghost), not the row's product. Pinned in Task 5.
4. **A kind filter that does not belong to the kind**, carried over when the kind changes or typed into the address (`?kind=bed&seats=6`), is dropped. It never filters silently. Pinned in Task 6 (address) and Task 7 (panel).
5. **Odd feed values**, which must give no value and never crash:
   - a seat parameter without a number, or outside 1–20 ("pro rodinu", "pro 60 osob");
   - a description that is only HTML or spaces, or longer than 2000 characters;
   - `http:` images, a repeated main image, more than 8 images.

   Pinned in Task 1 and Task 2.

## What the fixtures say (measured while planning)

**Seat parameters:** only one shop has one. Nejlevnějšínábytek (Heureka `PARAM`) writes `PARAM_NAME` "Počet osob" with `VAL` "pro 6 osob" (table JURIEN).
- No fixture has "Počet míst", "Počet miest" or "Počet míst k sezení". The reader still accepts these names, as the spec lists them.
- Kondela's params are only `MATERIAL`, `HMOTNOST`, `FARBA` and `PREVEDENIE`.
- Tvojregal's params hold sizes and materials.
- Bonami (Google feed) has no parameters. Its `g:product_detail` blocks are nested, so the reader skips them; they hold only "Last category" and "description_eng".

**Extra images:**

| Shop | Where the extra images are |
|---|---|
| Bonami | Repeated `g:additional_image_link` elements, one URL each (up to 10 per product in `bonami-sk.xml`). |
| Kondela CZ/SK | One `IMGURL_ALTERNATIVE` element holding up to 25 URLs separated by `;`. |
| Tvojregal | Repeated `IMGURL_ALTERNATIVE` elements. |
| Nejlevnějšínábytek | None; `IMGURL` only. |

**Descriptions:**

| Shop | Description |
|---|---|
| Bonami | `g:description`, plain, short. |
| Kondela | `DESCRIPTION`, plain text with line breaks, sometimes starting with a stray `;"`. Leave that as it is. |
| Nejlevnějšínábytek | `DESCRIPTION`, plain text. |
| Tvojregal | `DESCRIPTION`, HTML in CDATA with `&nbsp;`, `<img>` and links; 3 of 17 are over 2000 characters once stripped. |

**Counts on the fixtures** (current kind and bounds rules, no page sizes):

| Kinds | Products | From the feed | Worked out | No value |
|---|---|---|---|---|
| Tables (`table`, `table_round`) | 7 | 1 | 4 | 2 (Bonami SK round table, Kondela FARO: no size) |
| Sofas (`sofa`, `sofa_bed`) | 12 | 0 | 12 | 0 |
| Corner and U sofas | 14 | 0 | 0 | 14 |
| Beds (`bed`, `bed_single`) | 6 | 5 from the name | 0 | 1 ("100x200": not a standard width) |
| Wardrobes | 7 | – | 7 have a width | 0 |

**Size per product:** the new columns take about 0.4–1.8 KB per product on the fixtures. Bonami CZ is the smallest; Tvojregal is the largest, because of its long HTML descriptions. At 72 000 products this can be anything from about 40 to about 200 MB once storage overhead is counted. That is why the estimate script exists: its answer decides, not this range.

---

### Task 1: Kind facts (seats, mattress width, wardrobe width bands)

**Files:**
- Create:
  - `src/domain/catalogue/kindFilters.ts` and `kindFilters.test.ts`;
  - `src/server/catalogue/kindFacts.ts` and `kindFacts.test.ts`.
- Modify: `src/domain/index.ts` (re-export).

**Interfaces:**
- Produces in `#/domain`:
  - `type KindFilterId = 'table-seats' | 'sofa-seats' | 'mattress' | 'wardrobe-width'`;
  - `kindFilterFor(kind: string): KindFilterId | null`:
    - `table`, `table_round` → `table-seats`;
    - `sofa`, `sofa_bed`, `sofa_corner`, `sofa_u` → `sofa-seats`;
    - `bed`, `bed_single` → `mattress`;
    - `wardrobe` → `wardrobe-width`;
  - `TABLE_SEAT_OPTIONS = [2, 4, 6, 8]` and `SOFA_SEAT_OPTIONS = [2, 3, 4]` (both `as const`);
  - `MATTRESS_WIDTHS = [900, 1200, 1400, 1600, 1800, 2000] as const` (mm) and `type MattressWidth`;
  - `WIDTH_BANDS`, a record keyed by `WIDTH_BAND_IDS = ['to-80', '80-120', '120-160', 'over-160']`. Each band is `{ above: number | null; upTo: number | null }` in mm (above is exclusive, upTo inclusive): `to-80` is up to 800; `80-120` is above 800 up to 1200; and so on;
  - `type WidthBand`;
  - `inWidthBand(width: number, band: WidthBand): boolean`.
- Produces in `src/server/catalogue/kindFacts.ts`:
  - `type FeedParam = { name: string; value: string }`;
  - `feedSeats(params: readonly FeedParam[]): number | null`;
  - `tableSeats(width: number, depth: number): number | null`;
  - `roundTableSeats(diameter: number): number | null`;
  - `sofaSeats(width: number): number`;
  - `seatsOf(kind: string, params: readonly FeedParam[], sizes: { width: number | null; depth: number | null }): { seats: number; source: 'feed' | 'size' } | null`;
  - `mattressWidthOf(kind: string, name: string, width: number | null): MattressWidth | null`.

**Rules:**

- `feedSeats`:
  - The parameter's name, lower-cased and trimmed, starts with "počet " and contains `osob`, `osôb`, `míst`, `miest`, `sedad` or `sedac`.
  - Its value's first whole number, if it is 1–20, is the answer. Otherwise the answer is null.
- `seatsOf`:
  - For seat kinds only (`kindFilterFor` gives a `*-seats` value). A feed parameter wins.
  - Otherwise:
    - `table`: `tableSeats` (the width is the long side, `LONG_SIDE` in `productSizes.ts`);
    - `table_round`: `roundTableSeats` of the width, or of the depth when the width is missing;
    - `sofa`, `sofa_bed`: `sofaSeats`;
    - `sofa_corner`, `sofa_u`: null.
- `tableSeats`:
  - A table is square when width and depth differ by 50 mm or less. A square table seats 4 from 700 mm, else 2.
  - Otherwise: per side = floor(width / 600); long sides used = 1 when depth < 650, else 2; ends = 2 when width ≥ 1600 and depth ≥ 800, else 0.
  - The result is per side × sides + ends; 0 gives null.
- `roundTableSeats`: floor(π × diameter / 600); 0 gives null.
- `sofaSeats`: ≤ 1750 → 2; ≤ 2300 → 3; otherwise 4.
- `mattressWidthOf`, for `bed` and `bed_single` only:
  - The name pattern is `(?<!\d)(\d{2,3})\s?[x×]\s?(\d{3})(?!\d)` (in cm, second number 190–220).
  - If the name has such a pair, its first number × 10 is the answer when it is in `MATTRESS_WIDTHS`, else null. The width is not used then: the name is more exact.
  - Without such a pair, the answer is the largest standard width S ≤ width with width − S ≤ 150. Otherwise null.

**Steps:**

- [ ] **Step 1: Write the failing tests.**
  - `kindFilters.test.ts`:
    - every `CATALOGUE_KINDS` kind maps as listed, and the rest give null;
    - `inWidthBand(800, 'to-80')`, `inWidthBand(801, '80-120')`, `inWidthBand(1200, '80-120')` and `inWidthBand(1601, 'over-160')` are true;
    - `inWidthBand(800, '80-120')` is false.
  - `kindFacts.test.ts`, with real names from the fixtures:
    - `tableSeats(1200, 700) === 4`, `(1400, 800) === 4`, `(1600, 900) === 6`, `(2200, 1000) === 8`;
    - `tableSeats(1200, 600) === 2` (one side), `(800, 800) === 4`, `(650, 650) === 2`, `(500, 400) === null`;
    - `roundTableSeats(1100) === 5`, `(900) === 4`, `(1200) === 6`;
    - `sofaSeats(1740) === 2`, `(1750) === 2`, `(1751) === 3`, `(2300) === 3`, `(2440) === 4`;
    - `seatsOf('table', [{ name: 'Počet osob', value: 'pro 6 osob' }], { width: 1200, depth: 700 })` equals `{ seats: 6, source: 'feed' }`;
    - `'pro rodinu'` and `'pro 60 osob'` fall back to `{ seats: 4, source: 'size' }`;
    - `seatsOf('sofa_corner', [], { width: 2620, depth: null }) === null`, while with `{ name: 'Počet míst k sezení', value: '5' }` it equals `{ seats: 5, source: 'feed' }`;
    - `seatsOf('desk', …) === null`;
    - `mattressWidthOf('bed', 'Tmavě šedá čalouněná dvoulůžková postel s roštem 180x200 cm Basti – Ropez', 1860) === 1800`;
    - `mattressWidthOf('bed_single', 'Postel s úložným prostorem, buk, 90x200, OTO', null) === 900`;
    - `mattressWidthOf('bed_single', 'Svetlosivá čalúnená jednolôžková posteľ s úložným priestorom s roštom 100x200 cm Bunny – Ropez', 1000) === null`;
    - for a name with no size: width 1660 → 1600, 1500 → 1400, 1970 → null, 1600 → 1600;
    - `'160 × 200 cm'` → 1600.
- [ ] **Step 2: Run the tests to see them fail.** Run `pnpm exec vitest run src/domain/catalogue src/server/catalogue/kindFacts.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement both modules.** Follow the rules above. `src/domain` stays free of server and React imports.
- [ ] **Step 4: Run the tests again.** Same command. Expected: PASS.
- [ ] **Step 5: Commit.** Message: `feat(catalogue): seats, mattress width and wardrobe bands by kind`.

### Task 2: Feed details, the import and the migration (with the size estimate)

**Files:**
- Modify:
  - `src/server/catalogue/types.ts`;
  - `googleFeed.ts` and `heurekaFeed.ts` (with their tests);
  - `importShop.ts` and `store.ts`;
  - `src/db/schema.ts`;
  - `package.json` (script `catalogue:size-estimate`).
- Create in `src/server/catalogue/`:
  - `productDetails.ts` and its test;
  - `catalogueRow.ts` and its test;
  - `sizeEstimate.ts` and its test.
- Create:
  - `scripts/catalogue/size-estimate.ts`;
  - the generated `drizzle/0005_*.sql` and its `drizzle/meta` files.

**Interfaces:**
- Consumes: Task 1's `seatsOf`, `mattressWidthOf`.
- Produces:
  - `FeedProduct` gains:
    - `images: string[]`: the extra images as the feed gives them. Google: `g:additional_image_link`. Heureka: `IMGURL_ALTERNATIVE`, each text split on `;`;
    - `params: FeedParam[]`: Heureka's `entry.params`; Google `[]`.
  - `productDetails.ts`:
    - `galleryOf(main: string | null, extra: readonly string[]): string[]`: main first, https only (`httpsOnly` from `feedValues.ts`), trimmed, no repeats, at most `MAX_IMAGES = 8`;
    - `plainDescription(raw: string): string | null`:
      - `<br>`, `</p>`, `</li>` and `</h*>` become line breaks, other tags go, and HTML entities are decoded;
      - spaces are collapsed within lines, with at most one empty line in a row;
      - the result is cut at the last space before 2000 characters, plus "…";
      - an empty result gives null;
    - `paramsOf(params: readonly FeedParam[]): Array<[string, string]>`:
      - keeps the feed's order;
      - skips empty names or values;
      - cuts each name and value to 200 characters, and keeps at most 40 pairs.
  - Stored `params` are an ordered array of `[name, value]` pairs, not an object. This is the plan's call: a jsonb object would lose the feed's order.
  - `catalogueRow.ts`: `catalogueRowOf(shop: Shop, product: FeedProduct, page: PageSizes | null): { row: CatalogueRow; outOfBounds: boolean } | null` (null when the kind is unmapped).
    - It is the body of `importShop`'s `flush` map, moved out: kind, bounds, `bedKindBySize`, tags, plus the new fields.
    - `importShop` calls it.
  - `catalogue_products` gets:
    - `images text[] not null default '{}'`;
    - `description text`;
    - `params jsonb not null default '[]'` (typed `$type<Array<[string, string]>>()`);
    - `seats smallint`, `seats_source text`, `mattress_width smallint`.

    `CatalogueRow` takes them through the inferred insert type.
  - `DATA_COLUMNS` in `store.ts` gains `images`, `description`, `params`, `seats`, `seats_source`, `mattress_width`. The first import after the migration therefore counts nearly every product as `changed`. That is expected; say so in the report.
  - `sizeEstimate.ts`:
    - `SIZE_LIMIT_MB = 250`;
    - `addedRowBytes(row: Pick<CatalogueRow, 'images' | 'description' | 'params' | 'seats' | 'seatsSource' | 'mattressWidth'>): number`. It uses Postgres-like sizes:
      - a text costs its UTF-8 bytes + 1 (under 127 bytes) or + 4;
      - `text[]` costs 24 + Σ(4 + bytes);
      - jsonb costs 4 + 1.25 × its JSON's bytes;
      - each smallint that is set costs 2;
    - `expectedSizeMb(input: { currentMb: number; addedBytes: number; overhead: number }): number`, which is currentMb + addedBytes × overhead / 1 048 576, rounded up to 1 MB.

**Steps:**

- [ ] **Step 1: Write the failing tests.**
  - `productDetails.test.ts`:
    - `galleryOf` keeps main first, drops `http:` and repeats of main, and caps at 8. With Kondela's `;`-split list it gives 8 https addresses.
    - `plainDescription`:
      - Tvojregal's first `DESCRIPTION` from the fixture has no `<` or `&nbsp;` and is at most 2001 characters ending in "…";
      - a cut never splits a word, and Czech letters at the cut stay whole;
      - `'<p> </p>'` → null;
      - Kondela's line breaks are kept.
    - `paramsOf`: 45 pairs → 40; a 250-character value → 200; order is kept.
  - `googleFeed.test.ts` and `heurekaFeed.test.ts`:
    - a `bonami-sk.xml` entry gives its `g:additional_image_link` list;
    - a `kondela-cz.xml` entry gives the `;`-split list;
    - `tvojregal-sk.xml` gives repeated elements;
    - `nejlevnejsinabytek-cz.xml` JURIEN's params contain `{ name: 'Počet osob', value: 'pro 6 osob' }`.
  - `catalogueRow.test.ts` ("fixture counts"): read every fixture through the readers and `catalogueRowOf` with `page: null`, and expect the counts from the table above.
    - Tables: 1 `feed`, 4 `size`, 2 none.
    - Sofas (`sofa`, `sofa_bed`): 12 `size`.
    - Corner and U sofas: 14 none.
    - Beds: 5 with a mattress width, 1 none.
    - If a number differs, check the reading before you change the expectation.
  - `sizeEstimate.test.ts`:
    - a 100-character ASCII description adds 101 bytes over `null`;
    - `expectedSizeMb({ currentMb: 78, addedBytes: 50 * 1048576, overhead: 1.5 }) === 153`.
  - `store.test.ts`: an upsert that changes only `description` marks the product changed; one with the same details does not.
- [ ] **Step 2: Run the tests to see them fail.** Run `pnpm exec vitest run src/server/catalogue`. Expected: FAIL.
- [ ] **Step 3: Implement.** Do it in this order:
  1. The readers.
  2. `productDetails.ts`.
  3. The schema columns.
  4. `catalogueRowOf`: `images: galleryOf(product.imageUrl, product.images)`, `description: plainDescription(product.description)`, `params: paramsOf(product.params)`, plus `seats`, `seatsSource` and `mattressWidth` from Task 1, using the bounded sizes.
  5. `importShop` on top of `catalogueRowOf`.
  6. `DATA_COLUMNS`.
  7. `sizeEstimate.ts`.
- [ ] **Step 4: Generate the migration.** Run `pnpm db:generate`. Expected: one new `drizzle/0005_*.sql` with only `ALTER TABLE "catalogue_products" ADD COLUMN` lines (a constant default does not rewrite the table). Do not run `pnpm db:migrate`.
- [ ] **Step 5: Write the estimate script.** `scripts/catalogue/size-estimate.ts`, run under `tsx` as `pnpm catalogue:size-estimate [--fixtures]`.
  - **Input.** With `--fixtures` it reads `src/server/catalogue/fixtures/*.xml`. Otherwise it streams each shop's `FEED_*` address, as `import.ts` does (`decodeFeed`, `withIdleTimeout`). Every entry goes through `catalogueRowOf(shop, product, null)` and `addedRowBytes`.
  - **Output.**
    - Per shop: the number of products, their added MB, and the seat counts (`feed` / `size` / none) for tables, for sofas and for corner and U sofas. Beds: with a mattress width / none.
    - **With `DATABASE_URL` set:** it only reads (no writes, no DDL): `pg_database_size(current_database())`, `pg_total_relation_size('catalogue_products')` and `sum(pg_column_size(t.*))` over the table. `overhead` is total / live, and it must be at least 1.
    - **Without `DATABASE_URL`:** `overhead = 2` and `--current-mb=<n>` is required.
  - **Verdict.** It prints `expectedSizeMb` and one line: `under 250 MB: may migrate` or `OVER 250 MB: do not migrate`.
  - **If over 250 MB:** stop and report the numbers to the owner. The levers are a shorter description cut or fewer images, but they are the owner's call: do not change the spec's caps.
  - **Script entry in `CLAUDE.md`:** goes in Task 8.
- [ ] **Step 6: Check the script on the fixtures.** Run `pnpm catalogue:size-estimate --fixtures --current-mb=78`. Expected: per-shop lines and counts that equal the fixture test, plus a verdict line. Put the output in the PR text.
- [ ] **Step 7: Run all catalogue tests.** Run `pnpm exec vitest run src/server/catalogue src/db`. Expected: PASS. The PGlite tests apply `0005` too.
- [ ] **Step 8: Commit.** Message: `feat(catalogue): store pictures, description, parameters and kind facts`.

**After merge, for the owner** (not done by the implementer). The rollout goes in this order, because the nightly import runs from `main` and writes the new columns, and the search selects them, so the database must have them before `main` does.
1. Run the size estimate from this branch: `pnpm catalogue:size-estimate` with the real `FEED_*` and a read-only `DATABASE_URL`. Go on only with "under 250 MB" and the owner's "yes".
2. Make a Neon snapshot branch.
3. Run `pnpm db:migrate` (applies `0005`).
4. Merge into `main` and deploy (`pnpm run deploy`).
5. Start the catalogue import by hand (the workflow's `workflow_dispatch`), so the columns fill now and not at the next night. Until then every row has `images = '{}'`, and the product view shows the main picture alone.
6. Report the real counts with:

   ```sql
   select kind, seats_source, count(*) from catalogue_products
   where removed_at is null and kind in ('table','table_round','sofa','sofa_bed','sofa_corner','sofa_u')
   group by 1, 2 order by 1, 2;

   select kind, mattress_width is not null as known, count(*) from catalogue_products
   where removed_at is null and kind in ('bed','bed_single') group by 1, 2;
   ```

### Task 3: Search: the kind filters and the card's new fields

**Files:**
- Modify:
  - `src/server/catalogue/search.ts` and `search.test.ts`;
  - `src/features/catalogue/remote.ts` and `remote.test.ts`;
  - `catalogueQuery.ts` and its test;
  - `cardText.ts` and its test.

**Interfaces:**
- Consumes: Task 1's `MATTRESS_WIDTHS`, `WIDTH_BAND_IDS` and `WIDTH_BANDS`; Task 2's columns.
- Produces:
  - **`searchQuerySchema`** gains:
    - `minSeats: z.int().min(1).max(20).optional()`;
    - `mattressWidth: z.literal(MATTRESS_WIDTHS).optional()`;
    - `widthBand: z.enum(WIDTH_BAND_IDS).optional()`.
  - **SQL:**
    - `seats >= $minSeats` and `mattress_width = $w`;
    - the band becomes `width > above` and/or `width <= upTo`, from `WIDTH_BANDS`;
    - a product with no value fails an active filter.
  - **`filtersKey`** appends `minSeats ?? null`, `mattressWidth ?? null` and `widthBand ?? null`. The cursor's shape does not change.
  - **`CatalogueCard`** gains `seats: number | null`, `seatsSource: 'feed' | 'size' | null` and `mattressWidth: number | null`, in the select list.
  - **`cardSchema` in `remote.ts`** gets these three fields with `.nullable().default(null)`, so answers without them (older mocks) still parse. `cardSchema` is now exported.
  - **`CatalogueFilters` and `CatalogueSearchBody`** gain `minSeats?`, `mattressWidth?` and `widthBand?`. `searchBody` leaves out the ones that are undefined.
  - **`detailsText(card)`** inserts after the size:
    - seats as "Seats: 6" (cs "Míst: 6") from the feed, or "Seats: ≈ 6" (cs "Míst: ≈ 6") when worked out;
    - the mattress as "Mattress 160 cm" (cs "Matrace 160 cm").

    These texts avoid plural forms.

**Steps:**

- [ ] **Step 1: Write the failing tests.**
  - `search.test.ts` on PGlite:
    - `minSeats: 6` keeps seats 6 and 8 and leaves out 4 and null;
    - `mattressWidth: 1600` keeps only 1600;
    - `widthBand: '80-120'` keeps widths 801 and 1200, and drops 800, 1201 and null;
    - a cursor from a query without `minSeats`, reused with it, throws `SearchRefused('bad-cursor')`;
    - a card carries `seats` and `seatsSource`.
  - `remote.test.ts`: a card without the new fields parses with nulls.
  - `cardText.test.ts`: "Seats: ≈ 6" and "Seats: 6".
- [ ] **Step 2: Run the tests to see them fail.** Run `pnpm exec vitest run src/server/catalogue/search.test.ts src/features/catalogue`. Expected: FAIL.
- [ ] **Step 3: Implement.** Add the message keys in en and cs.
- [ ] **Step 4: Run the tests again.** Same command. Expected: PASS.
- [ ] **Step 5: Commit.** Message: `feat(catalogue): filter the search by seats, mattress width and wardrobe width`.

### Task 4: The product endpoint and the browser's request

**Files:**
- Create:
  - `src/domain/catalogue/productId.ts`;
  - `src/server/catalogue/productDetail.ts` and its test;
  - `src/server/catalogue/productApi.ts` and its test;
  - `src/routes/api/catalogue_.product.ts`;
  - `src/features/catalogue/productRemote.ts` and its test.
- Modify:
  - `src/server/catalogue/api.ts` (export `answer`, `refuse`);
  - `shops.ts` (`hidesOldPrice(shop: ShopId): boolean`, used by `search.ts` too);
  - `src/domain/taste/match.ts` and its test;
  - `src/features/catalogue/remote.ts` (reason `not-found`);
  - `catalogueErrors.ts` and its test.

**Interfaces:**
- Produces in the domain: `styleMatchParts(profile: TasteProfile, tags: ProductTags): { palette: PaletteId | null; materials: MaterialId[] }`.
  - The palette counts when `profile.palettes[p] > paletteMean(profile)`.
  - Each material counts when its value is `> materialsMean(profile)`.
- Produces in the domain: `PRODUCT_ID = /^[a-z-]{2,40}:\S{1,150}$/` in `src/domain/catalogue/productId.ts` (re-exported from `#/domain`). The address schema in the browser uses it too, and importing it from `src/server` would pull Drizzle into the client bundle.
- Produces in `productDetail.ts`:
  - `interface CatalogueVariant extends CatalogueCard { colour: string | null }`;
  - `interface CatalogueProductDetail extends CatalogueVariant { images: string[]; description: string | null; params: Array<[string, string]>; tags: ProductTags }`;
  - `getProductDetail(db, id: string, profile: TasteProfile | null): Promise<{ product: CatalogueProductDetail & { score: number | null }; variants: Array<CatalogueVariant & { score: number | null }> } | null>`.
    - The product must not be removed.
    - The variants come from its `group_id`, in its own market, not removed, ordered by price and id, at most 24, the product included. A product without a group is its own only variant.
    - `tier: null`, `unknownSides: []`, `variantCount` is the number of variants.
    - The old price follows `hidesOldPrice`.
    - The score is `tasteMatch`.
- Produces in `productApi.ts`: `answerProductRequest(request, context)` with the same context as `answerCatalogueRequest`, minus `country`.
  - **Order of checks:**
    1. 401 `signed-out`;
    2. 409 `other-user` (`x-owner-id`);
    3. 405 `invalid` (not GET);
    4. 503 `unavailable` (no database);
    5. 429 `too-many` (`CATALOGUE_LIMITER`);
    6. 400 `invalid` (`id` fails `z.string().max(200).regex(PRODUCT_ID)`);
    7. 404 `not-found`.
  - **200 answer:** `{ status: 'ok', product: { ...detail, matchesStyle, styleMatch: matchesStyle ? styleMatchParts(...) : null, affiliateUrl }, variants: [{ ...variant, matchesStyle, affiliateUrl }] }`. It carries `cache-control: no-store`, and a database error is 503.
- Produces in `productRemote.ts`: `fetchCatalogueProduct(ownerId: string, id: string, signal?: AbortSignal): Promise<CatalogueProductView>`.
  - It sends `GET /api/catalogue/product?id=<encoded>` with `x-owner-id`.
  - `CatalogueProductView = { product: ProductDetailView; variants: VariantView[] }`. The types are built from `cardSchema.extend(...)`:
    - `images`: an array of strings starting with `https://`, at most 8;
    - `description`: at most 2000 characters, or null;
    - `params`: tuples of two strings of at most 200, at most 40;
    - `colour`: nullable;
    - `styleMatch`: nullable.
  - The whole answer must parse, else it throws `CatalogueUnavailable('unavailable')`. A 404 throws `CatalogueUnavailable('not-found')`, which cannot be retried. Its message is "This product is no longer in the catalogue." (cs "Tento produkt už v katalogu není.").

**Steps:**

- [ ] **Step 1: Write the failing tests.**
  - `productApi.test.ts` on PGlite, built like `api.test.ts`:
    - signed out → 401; another owner → 409; POST → 405;
    - `id=nope` or `id=` → 400, and the database is never queried (use a db whose `execute` throws);
    - an unknown id → 404; a removed product → 404;
    - a product in a group of three in `cz` plus one in `sk` gives 3 variants, not the `sk` one;
    - a removed variant is left out, and an out-of-stock one is listed with `available: false`;
    - a limiter that says no → 429;
    - `styleMatch` names the palette that lifted the score.
  - `match.test.ts`: `styleMatchParts`.
  - `productRemote.test.ts`: an answer with an `http:` image is refused (`unavailable`); 404 → `not-found`.
- [ ] **Step 2: Run the tests to see them fail.** Run `pnpm exec vitest run src/server/catalogue src/domain/taste src/features/catalogue/productRemote.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** The route file follows `catalogue.ts` (`GET` only, `limiterOf(env.CATALOGUE_LIMITER)`).
- [ ] **Step 4: Run the tests again.** Same command. Expected: PASS.
- [ ] **Step 5: Commit.** Message: `feat(catalogue): product detail endpoint with the variants of its group`.

### Task 5: The product view, and its step in the editor's panel

**Files:**
- Create in `src/features/catalogue/`:
  - `productView.ts` and its test;
  - `useProductView.ts`;
  - `useFoldedText.ts`.
- Create in `src/features/catalogue/components/`:
  - `ProductView.tsx`;
  - `ProductGallery.tsx`;
  - `ProductVariants.tsx`;
  - `ProductDescription.tsx`;
  - `FinderProductStep.tsx`.
- Modify:
  - `components/ProductRow.tsx`, `components/FinderResults.tsx` and `components/CatalogueFinder.tsx`;
  - `useCatalogueFinder.ts`;
  - `messages/*.json`;
  - `e2e/catalogue-panel.spec.ts`.

**Interfaces:**
- Consumes: Task 4's `fetchCatalogueProduct`; `catalogueQueryOptions`; `placeJudge`'s `statusOf`; `useFinderPicking`'s `hover` and `choose`.
- Produces in `productView.ts`:
  - `variantLabel(variant: VariantView, all: readonly VariantView[]): string`. It gives the colour when the group's colours differ, else `sizeText`, else the name;
  - `seatsText(card): string | null`;
  - `mattressText(card): string | null`;
  - `styleMatchText(match): string`, for example "Matches your style · Warm neutrals, Wood".
- Produces `useProductView(ownerId: string, productId: string)`. It is a `useQuery` with key `['catalogue-product', ownerId, productId]`, `catalogueQueryOptions`, `placeholderData: keepPreviousData` (a variant's switch does not blank the view) and `retry: false` for `not-found`. It returns:
  - `{ detail, card, variants, error, isPending, isSwitching }`;
  - `card` is a `CatalogueCardView` of the shown product, which is what "Choose" or "Put on a plan" takes.
- Produces `ProductView` props:

  ```ts
  {
    productId: string
    ownerId: string
    onShowVariant: (id: string) => void
    action: { label: string; run: (card: CatalogueCardView) => void }
    statusOf?: (card: CatalogueCardView) => CardStatus   // panel only
    onShown?: (card: CatalogueCardView | null) => void   // panel: the ghost
    headingRef: RefObject<HTMLHeadingElement | null>
  }
  ```

  **Content** (in this order):
  - the gallery;
  - name (h2, `tabIndex={-1}`) and shop;
  - the variants;
  - the size (`sizeText`, "Size not stated" when none), seats and mattress;
  - price, and the old price with `m.catalogue_old_price()`;
  - colour and material tags (`paletteName`, `materialName`) and the `styleMatch` line;
  - the description;
  - the action button, and "Open in the shop ↗ · Partner link" with `rel` as in `ProductRow`.

  The panel also shows the status (`statusText`, `RoomBar`). The view does not list the params (the spec's content list has none; the endpoint still sends them).
- **`ProductGallery`:**
  - a fixed `aspect-square` frame on `bg-accent`, with `object-contain`;
  - thumbnails as buttons (`aria-label` "Photo 2 of 5", `aria-pressed`), and Left and Right arrows on the frame;
  - thumbnails are `loading="lazy"`;
  - no image: an empty frame.
- **`ProductVariants`:**
  - the list is shown only when there is more than one variant;
  - each variant is a button with label, price and "Not in stock";
  - the shown one is `aria-current="true"`.
- **`ProductDescription`:**
  - `whitespace-pre-line line-clamp-6`;
  - "Show more" / "Show less" (`aria-expanded`) only when `useFoldedText` measures an overflow (`scrollHeight > clientHeight`, again on resize).
- **`useCatalogueFinder`** loses `markedId` and `mark`. It gains:
  - `openedId: string | null`;
  - `open(card)`;
  - `closeView()`, which clears the ghost and focuses the row `[data-roving-id="<CSS.escape(id)>"]` inside the panel;
  - `showVariant(id)`.
- **`ProductRow`:** `onMark` and `isMarked` are replaced by `onOpen(card)`.
  - A click on the row (not on its links or buttons) opens the view, and so does Enter on the row itself.
  - Hover and focus still show the ghost.
  - `aria-current` goes.
  - `catalogue_row_hint` is now "Enter: details" (cs "Enter: podrobnosti").
- **`FinderProductStep`:**
  - a "Back to the list" button (cs "Zpět na seznam") and the `ProductView`, with action "Choose" → `finder.choose(card)`;
  - it is laid absolutely over the results area, which gets `inert` while the step is open, so its scroll and virtual rows stay as they were;
  - on open, the focus goes to the heading;
  - `onShown` calls `finder.hover`.
- **`CatalogueFinder`:** while a view is open, Escape runs `closeView` (and stops there); otherwise it closes the panel as today.

**Steps:**

- [ ] **Step 1: Write the failing tests.**
  - `productView.test.ts`:
    - `variantLabel` gives the colour for colour variants and the size for size variants;
    - `seatsText` gives "Seats: ≈ 4" for `seatsSource: 'size'`.
  - `e2e/catalogue-panel.spec.ts`. Mock `**/api/catalogue/product**` with a product, 3 images and two variants:
    - the row's description is "Enter: details", replacing "Press Enter to choose it.";
    - Enter on a row opens the view (heading focused), and the item's product name stays hidden: a stray Enter chose nothing;
    - choose the second variant: the ghost shows the variant's size, and "Choose" puts the variant's name on the item (Review Focus 3);
    - Escape closes the view, the panel stays open, and the row has the focus;
    - "Back to the list" does the same;
    - on a tablet, a tap on a row opens the view and shows the ghost; "Choose" inside chooses (this replaces the "a tap marks" test).
- [ ] **Step 2: Run the e2e test to see it fail.** Run `pnpm test:e2e --project=chromium e2e/catalogue-panel.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Keep each component under about 150 lines. Motion: the step slides in with `x: 16 → 0`, `opacity`, `MOTION.base`.
- [ ] **Step 4: Run the checks.**
  - Run `pnpm exec vitest run src/features/catalogue` and the e2e above. Expected: PASS.
  - In the browser, the view's frame causes no layout shift when images arrive.
- [ ] **Step 5: Commit.** Message: `feat(catalogue): product view, opened from a row in the panel`.

### Task 6: `/catalog` as layout B, with the product sheet

**Files:**
- Create:
  - `src/components/ui/sheet.tsx` (`pnpm dlx shadcn@latest add sheet`; check that it imports from `radix-ui`, as `dialog.tsx` does);
  - in `src/features/catalogue/`: `kindGroups.ts` and its test (move `kindLabel` here from `kindTiles.ts`), `catalogRows.ts` and its test (`needsMore` from `catalogGrid.ts`, one column), and `useProductSheet.ts`;
  - in `src/features/catalogue/components/`: `CatalogSidebar.tsx`, `KindList.tsx`, `KindFilter.tsx`, `FiltersSheet.tsx`, `CatalogHeading.tsx`, `CatalogRows.tsx`, `CatalogRow.tsx` and `ProductSheet.tsx`.
- Modify:
  - `catalogSearch.ts` and its test, `finderChoice.ts` and its test, `useCatalogPage.ts`;
  - `components/CatalogScreen.tsx`, `CatalogResults.tsx`, `CatalogHeader.tsx` (the market switch moves to the sidebar) and `FilterMenu.tsx` (new prop `kind`; it renders `KindFilter` last);
  - `e2e/catalog-page.spec.ts`;
  - `messages/*.json`.
- Delete:
  - `components/KindTiles.tsx`, `kindTiles.ts` and its test;
  - `components/CatalogFilters.tsx`, `components/CatalogGrid.tsx`, `catalogGrid.ts` and its test;
  - `useGridLayout.ts`, `components/ProductCard.tsx`, `components/SkeletonCards.tsx` (use `SkeletonRows`).

**Interfaces:**
- **`kindGroups.ts`:**
  - `KIND_GROUPS: ReadonlyArray<{ id: 'living' | 'bedroom' | 'dining' | 'study' | 'hall-bath' | 'lighting'; kinds: readonly CatalogueKind[] }>`, in the spec's order:
    - living: `sofa`, `sofa_corner`, `sofa_u`, `sofa_bed`, `armchair`, `pouf`, `coffee_table`, `tv_stand`, `bookshelf`, `shelf`, `rug`;
    - bedroom: `bed`, `bed_single`, `wardrobe`, `nightstand`, `dresser`;
    - dining: `table`, `table_round`, `chair`, `bar_stool`, `bench`, `sideboard`;
    - study: `desk`, `office_chair`;
    - hall-bath: `shoe_cabinet`, `mirror`, `bathroom_cabinet`;
    - lighting: `ceiling_lamp`, `pendant_lamp`, `floor_lamp`, `table_lamp`;
  - `groupName(id): string`. English: "Living room", "Bedroom", "Dining", "Study", "Hall and bath", "Lighting". Czech: "Obývací pokoj", "Ložnice", "Jídelna", "Pracovna", "Předsíň a koupelna", "Osvětlení".
- **`FinderChoice`** gains `minSeats?: number`, `mattressWidth?: MattressWidth` and `widthBand?: WidthBand`.
  - `filtersOf(choice, kinds, sort, kind: string)` sends only the filter `kindFilterFor(kind)` allows, and only one of its options.
  - `activeFilters`, `withoutFilter` (chip id `kind-filter`) and `changedFilterCount` count it too.
  - The chip labels are "6+ seats", "Mattress 160 cm" and "Width 80–120 cm".
- **`CatalogSearch`** gains:
  - `seats?: number`, `mattress?: number` (cm), `wardrobe?: WidthBand`;
  - `product?: string` (`PRODUCT_ID` from `#/domain`, `.catch(undefined)`).

  The schema's transform drops a kind filter that does not belong to the kind, or a value not among its options. `searchOf` never writes `product`. `withProduct(search, id | undefined)` adds or removes it.
- **`KindFilter`** props: `{ kind: string; choice: FinderChoice; onChange }`.
  - It renders nothing when `kindFilterFor(kind)` is null.
  - Otherwise: a fieldset with a legend ("Seats", "Mattress width", "Width") and `FilterToggle`s for the options. One can be on at a time; pressing the active one clears it.
- **`useCatalogPage`:**
  - it loses `isFilterMenuOpen`, `chips`, `removeFilter`, `showAllKinds` and `toggleAllKinds`;
  - it gains `searchFor(kind): CatalogSearch` (for `KindList`'s `<Link>`s, keeping the choice) and `openProduct(id)`;
  - the product's id comes from `search.product`.
- **`useProductSheet(search)`:**
  - `openProduct(id)` navigates (push) with `product` and remembers that it opened it in this page;
  - `close()`:
    - if it opened the product, it calls `router.history.back()`;
    - otherwise (a pasted link) it navigates with `replace: true` and no `product`;
    - then it focuses the row with that `data-roving-id`, or the `h1` when the row is not on screen.
  - `showVariant(id)` navigates with `replace: true`.
- **`CatalogRow`:** picture, name, "shop · size · seats", old price with its label, price, "Put on a plan", and "Shop ↗ · Partner link".
  - A click or Enter on the row opens the sheet.
  - Its description is "Enter: details".
  - It is `role="listitem"` in a `useRovingFocus` list.
  - `CatalogRows` is a `useWindowVirtualizer` list of rows with an estimate of 120 px. It asks for the next page 6 rows from the end (`needsMore`).
- **Layout (`CatalogScreen`):**
  - header;
  - `main` as `lg:grid lg:grid-cols-[16rem_1fr] gap-8`;
  - from `lg` (1024 px), `<aside aria-label="Kinds and filters">` holds `CatalogSidebar`: `KindList` (`nav` named "Kind", one `h3` and a list of `<Link aria-current="page">` per group), `FilterMenu` with `kind`, and `MarketSwitch` under a "Country" label;
  - under `lg`, a "Kinds and filters" button (cs "Druhy a filtry") opens `FiltersSheet` (`Sheet`, `side="left"`) with the same `CatalogSidebar`. Radix keeps the focus inside, Escape closes, and the focus returns to the button;
  - right: `CatalogHeading` (h1 = `kindLabel(kind)`, `SortTabs` beside it, `SortNote` under the sorts), `QuizNote`, then `CatalogResults` with rows.
- **`ProductSheet`:**
  - `Sheet side="right"`, about `w-[min(32rem,100vw)]`, open while `search.product` is set;
  - `onOpenChange(false)` runs `close`, and `onCloseAutoFocus` is `preventDefault`, so `close` places the focus;
  - it holds a `ProductView` with action "Put on a plan" → `page.putOnPlan(card)`. `ChooseProjectDialog` opens above the sheet, and Escape closes the top one first;
  - a `not-found` error shows `CatalogueError` inside the sheet, with its close button.

**Steps:**

- [ ] **Step 1: Write the failing unit tests.**
  - `kindGroups.test.ts`: every `CATALOGUE_KINDS` kind is in exactly one group, and there is no other kind.
  - `catalogSearch.test.ts`:
    - `?kind=table&seats=6` keeps `seats: 6`;
    - `?kind=bed&seats=6` drops it; `?kind=table&seats=7` drops it; `?kind=bed&mattress=150` drops it; `?kind=wardrobe&wardrobe=80-120` keeps it;
    - `searchOf('bed', { ...choice, minSeats: 6 })` has no `seats` (Review Focus 4);
    - `product` accepts `bonami-cz:123` and drops `'<script>'`.
  - `finderChoice.test.ts`: a chip for "6+ seats", and `withoutFilter(…, 'kind-filter')` clears it.
- [ ] **Step 2: Rewrite the e2e tests in `e2e/catalog-page.spec.ts`.**
  - "kind tiles switch the list" becomes "the kind list switches the list":
    - the `navigation` named "Kind" shows group headings;
    - "Double bed" → `kind=bed`;
    - filters are visible without a button;
    - the sort stays in the address.
  - New tests:
    - "Seats 6+" on `kind=table` sends `minSeats: 6` and writes `seats=6`; switching to sofa drops it.
    - A click on a row opens the sheet with `?product=`; Back closes it and the focus is on that row; Enter on a focused row opens it; Escape closes it.
    - `goto('/catalog?product=bonami-cz:gone')`, with the product mock answering 404: the sheet says "This product is no longer in the catalogue."; Escape leaves the URL on `/catalog` without `product`, and the `h1` is focused (Review Focus 1 and 2).
    - In the sheet, "Put on a plan" opens the project picker.
    - At a 900 px wide viewport, "Kinds and filters" opens the sheet; Escape closes it and the button is focused.
    - Keep the existing "edited by hand", "put on a plan", "guest" and "too many" tests working.
- [ ] **Step 3: Run the tests to see them fail.** Run `pnpm exec vitest run src/features/catalogue` and `pnpm test:e2e --project=chromium e2e/catalog-page.spec.ts`. Expected: FAIL.
- [ ] **Step 4: Implement, then delete the files listed above.** Run `pnpm lint` to catch imports left behind.
- [ ] **Step 5: Run the tests again.** Same commands. Expected: PASS.
- [ ] **Step 6: Check the page by eye.** Look at 1280, 1024 and 400 px (the `web-preview` skill or Chrome):
  - no horizontal scroll;
  - the sidebar is sticky on desktop;
  - photos keep their frame.
- [ ] **Step 7: Commit.** Message: `feat(catalogue): /catalog as layout B with the product sheet`.

### Task 7: The kind's filter in the editor's panel

**Files:**
- Modify:
  - `src/features/catalogue/useCatalogueFinder.ts`;
  - `components/CatalogueFinder.tsx`;
  - `finderChoice.test.ts`;
  - `e2e/catalogue-panel.spec.ts`.

**Interfaces:**
- Consumes: Task 6's `KindFilter` (through `FilterMenu`'s `kind` prop) and `filtersOf(choice, kinds, sort, kind)`.
- The finder passes `item.kind` to `FilterMenu` and to `filtersOf`. Statuses, the ghost and the place limits do not change.

**Steps:**

- [ ] **Step 1: Write the failing tests.**
  - `finderChoice.test.ts`: `filtersOf({ ...INITIAL_CHOICE, minSeats: 6 }, ['bed'], 'price-asc', 'bed')` has no `minSeats`; with kind `table` it has `minSeats: 6` (Review Focus 4).
  - E2E: a dining table in a room, `K`, open "Filters", choose "6+". The search body carries `minSeats: 6`, and a chip "6+ seats" appears and removes it.
- [ ] **Step 2: Run the tests to see them fail.** Run `pnpm exec vitest run src/features/catalogue/finderChoice.test.ts` and the e2e. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests again.** Same commands. Expected: PASS.
- [ ] **Step 5: Commit.** Message: `feat(catalogue): the kind's filter in the panel`.

### Task 8: Docs and the whole check

**Files:**
- Modify:
  - `CLAUDE.md`: the catalogue lines (feeds, store, search, interface);
  - the Commands section (`pnpm catalogue:size-estimate`);
  - `docs/PLAN.md` (decision log, 2026-12-01).

**Steps:**

- [ ] **Step 1: Update `CLAUDE.md`.** Cover:
  - the new columns and their caps, and the readers' sources (`g:additional_image_link`, `IMGURL_ALTERNATIVE` split on `;`, `PARAM`);
  - `kindFacts.ts` and `kindFilters.ts`;
  - the search's `minSeats`, `mattressWidth` and `widthBand`;
  - `GET /api/catalogue/product`;
  - `ProductView` in its two places (the sheet with `?product=`, the panel step), with a row's click or Enter opening it and "Choose" alone choosing;
  - layout B with the sidebar and the "Kinds and filters" sheet;
  - `KindTiles` removed;
  - the estimate script and the 250 MB rule.
- [ ] **Step 2: Add the plan's own calls to the decision log in `docs/PLAN.md`,** marked "reported to the owner":
  - params are stored as ordered pairs;
  - a mattress size in the name that is not standard gives no value;
  - the sofa seat options are 2+, 3+ and 4+;
  - the band edges: up to 800 / 801–1200 / 1201–1600 / over 1600 mm;
  - the view does not list the params yet.
- [ ] **Step 3: Run the whole check.** Run `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`. Expected: all pass.
- [ ] **Step 4: Run e2e in Chromium.** Run `pnpm test:e2e --project=chromium`. Expected: all pass.
- [ ] **Step 5: Run Firefox and WebKit against the build.** Run `pnpm build && E2E_PORT=3111 CI=1 pnpm test:e2e --project=firefox --project=webkit`. Expected: all pass.
- [ ] **Step 6: Commit.** Message: `docs: catalogue page B, product view and kind filters`. Then merge into `dev` per the Git flow. Do not push, deploy or migrate before the owner's "yes" (Task 2, "After merge").
