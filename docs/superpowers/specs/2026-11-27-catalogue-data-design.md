# Catalogue from partner feeds: data (Phase 3b, B2)

Date: 2026-11-27. Roadmap: `docs/plans/2026-11-24-phase-3b-roadmap.md`, block B. The feed checks that come before this are in the decision log, `docs/PLAN.md`, 2026-11-25 and 2026-11-26.

## Intent

A person who plans an apartment should find real products that fit a place on the plan and suit their taste, with a price and a link to the shop.
moveinly earns the shops' affiliate commission on those links.

This document covers only the data under that feature:
- which products are kept;
- how the shops' feeds get into the database every day;
- how a shop's category becomes one of our kinds of furniture;
- where each size comes from;
- the style tags;
- how the catalogue is searched.

The interface (how a person searches and picks) is B8. It gets its own design with mockups.

## Goals

- A catalogue of products from four shops that serve Czechia and Slovakia: Bonami (CZ, SK), Nejlevnějšínábytek (CZ), Kondela (CZ, SK) and Tvojregal (SK). Its prices, stock and range are refreshed every night.
- Every size has a known source, so that the "does it fit" check (C3) knows how far to trust it.
- Sizes a feed does not give (the depth of Bonami's sofas and storage) are read from the product's page by a script. The script reads slowly, in portions, once per product; after that it reads only new products.
  eHUB has allowed reading the pages (owner, 2026-11-27), so the script is part of this work from the start.
- One search for B7, C3 and D. It filters by market, kind, stock, sizes and price, and sorts by how well a product suits the person's taste profile.

## Non-goals

- The interface (B8), and the affiliate notice and legal texts (B9).
- The rules that set the style, palette and material tags (B6). This document only keeps the place for them.
- How much taste weighs against price. The owner decides this later, from options compared side by side (owner, 2026-11-27).
- Decor (cushions, vases, textiles, pictures). It cannot stand on the plan; it may come later as its own kind (owner, 2026-11-27).
- Shops and markets outside Czechia and Slovakia.
- A link from a product in a plan back to the catalogue. The plan keeps its own copy, as now. A schema change for this belongs to C4 or B8 if it is needed.

## Anti-goals

- **A wrong size.** It is worse than a missing one: someone buys a sofa on it. A side that is not clear stays empty, as `findSizes` already does.
- **Showing a product the person cannot get:** another country, or out of stock.
- **Burdening a shop's site.** Pages are read only with permission, slowly, and the reading stops at the first sign of refusal.
- **A catalogue anyone can download whole.** The catalogue is behind sign-in (decision 101).
- **Outgrowing the free Neon plan** (0.5 GB) without noticing.

## Decisions taken (owner, 2026-11-26 and 2026-11-27)

- Taste **sorts** and never filters. Products without a style tag go **last**.
- A product whose size is not in the feed is still taken. The missing side is read from the product's page by a separate script and stored in its own table. eHUB has allowed this.
- Only products that can stand on the plan, that is, that map to one of our item kinds (furniture, lights, rugs). Decor comes later.
- Markets: **CZ and SK only.** Every product has a market. The person sees the shops of their market.
- Approach 1 (below): tables in Neon, an import script in GitHub Actions, search on the server.
- The streaming XML parser `saxes` is accepted as a dependency.
- **Kinds:** products map to our existing kinds, plus five new ones that are added to the editor first, as a small task of their own:
  - `sideboard` (sideboard, buffet);
  - `pouf`;
  - `bench`;
  - `sofa_bed`;
  - `pendant_lamp` (a light that hangs from the ceiling).

  Each new kind gets names in `en` and `cs`, a preset size, a line in `MODELS` (3D) and its catalogue group. Dining chairs map to `chair`.
- **Available** means **can be ordered**, not only in stock now. Made-to-order and backorder products count. The delivery time is kept and shown. Only what cannot be ordered is hidden.
- **Unknown sizes in a search with size limits come in three tiers:**
  1. every side the limits name is known and fits;
  2. the known sides fit and one or more needed sides are unknown ("check the depth");
  3. no needed side is known: these do not come back at all.

  Within a tier, the order is taste, then price.

## Approaches considered

1. **Tables in Neon, search on the server** (chosen).
   - A nightly script in GitHub Actions streams the feeds into Postgres. A server function answers searches with one SQL query, the taste score included. The Worker only passes 20–50 rows on, so the 10 ms CPU limit is not at risk.
   - The catalogue stays behind sign-in, and C3 and D use the same data.
   - Cost: a round trip to the database (Frankfurt) for every search.
2. **Static JSON files per kind and market, searched in the browser.**
   - Search would be instant.
   - But the files are public, so anyone can download the whole catalogue and sign-in means nothing. Every price change would rebuild the files, and C3 and D would have to download megabytes.

## The shops and their feeds

| Shop | Market, currency | Feed | Sizes in the feed |
|---|---|---|---|
| Bonami | CZ (CZK); SK (EUR) | Google (Atom): `https://www.bonami.cz/feed/google.xml` (it redirects to `kfeeds.bonami.cz`), about 182 MB; Bonami.sk has the same kind of feed (its address is to be confirmed) | `g:product_width` = Šířka, `g:product_height` = Výška, `g:product_length` = Délka (length, **not depth**); "N cm", sometimes a decimal. No depth for sofas and storage |
| Nejlevnějšínábytek | CZ (CZK) | Heureka: `/db/xml/affil_vse.xml` | `PARAM` named `Šířka`, `Hloubka`, `Výška` |
| Kondela | CZ (CZK); SK (EUR) | Heureka, through Mergado | Only in the description: "Rozměry (ŠxHxV): 95x100x81 cm" (Š width, H depth, V height) |
| Tvojregal | SK (EUR) | Heureka | `PARAM` |

- Variants of a product come as separate entries. In the Google feed they share `g:item_group_id`; in Heureka they share `ITEMGROUP_ID`.
- None of these feeds carries affiliate links. The link is built as an eHUB deeplink (see "Affiliate link").
- The feed addresses are configuration, not code: a GitHub Actions variable per shop. An address that carries a token is a secret.

## Data

All sizes are integer millimetres. Prices are integers in the smallest unit of the currency, as in plan products. The tables live in `src/db/schema.ts` with a Drizzle migration.

### `catalogue_products`: one row per variant

| Column | Meaning |
|---|---|
| `id` text, primary key | `<shop>:<the shop's product id>`, for example `bonami-cz:1540052` |
| `shop` | `bonami-cz`, `bonami-sk`, `nejlevnejsinabytek-cz`, `kondela-cz`, `kondela-sk`, `tvojregal-sk` |
| `market` | `cz` or `sk` |
| `group_id` | The shop's variant group, prefixed like `id`. Null when the product has no variants |
| `name` | Up to 200 characters, as the shop writes it |
| `url` | The product's page in the shop (https) |
| `image_url` | The main picture, linked and not copied |
| `price`, `currency` | Integer and ISO 4217 code |
| `available` | Can be ordered, by the feed (in stock, made to order or backorder) |
| `delivery_days` | The shop's delivery time in days, when the feed gives it; null when it does not |
| `kind` | One of our item kinds (`sofa_corner`, `wardrobe`, …). A product without a kind is not stored |
| `shop_category` | The shop's category path as given, for checking the mapping |
| `width`, `depth`, `height` | The best value known for each side, or null |
| `size_sources` jsonb | The source of each side: `feed` (a feed field), `text` (the feed's description), `page` (the product's page) |
| `colour`, `materials` | The shop's own words (the feed's colour and material fields), kept for the tag rules (B6) |
| `style`, `second_style`, `palette`, `tag_materials` | Our tags (ids from `src/domain/taste/styles.ts`), null until B6 sets them |
| `tag_source` | `rules`, `manual` or `model`; null with no tags |
| `first_seen_at`, `last_seen_at`, `updated_at` | Times |
| `removed_at` | Set when the product left its feed. The row is kept, so a link from a plan still makes sense |

Indexes:
- `(market, kind, available)` where `removed_at` is null. This is what every search starts from.
- `(group_id)`.

The description is read for sizes and tags during import, but it is **not stored**. Leaving it out keeps the table small: about 60 000 rows of about 1 KB is around 60 MB plus indexes.

### `catalogue_page_sizes`: sizes read from product pages

| Column | Meaning |
|---|---|
| `product_id` text, primary key | A `catalogue_products.id` |
| `status` | `pending`, `found`, `none` (the page states no size), `failed` |
| `width`, `depth`, `height` | What the page says |
| `attempts`, `next_attempt_at`, `fetched_at` | For retries and for checking again |

- This table survives every feed import, and a change of the feed's format.
- The import puts a product here as `pending` when a side its kind needs is missing (see "Sizes").

### `catalogue_imports`: one row per import run of a shop

It records:
- the shop and its start and end times;
- how many products were seen, new, changed, removed, without a kind (`unmapped`) and without any size;
- the error, if there was one.

This is how anyone can see that an import ran and what it lost. Above all, the `unmapped` count shows how much the category mapping misses.

## Import (every night, GitHub Actions)

- `scripts/catalogue/import.ts` takes the shops one after another. For each shop it fetches the feed, **streams** it through `saxes` and turns every entry into a shop-neutral record with a pure parser. There is one parser per format: Google (Atom) and Heureka. Then it writes in batches.
- Pure code lives in `src/server/catalogue/`: the parsers, the mapping to kinds, the size merge and the store functions. It is tested on cut-down fixtures of the real feeds and on PGlite, like `src/server/products`.
- The script part only streams, fetches and logs.
- **Writing.** Each batch is `INSERT … ON CONFLICT (id) DO UPDATE`, which sets `last_seen_at`.
- **Removing.** After a shop's feed has been read **to its end without an error**, its products not seen in this run get `removed_at`.
  - Guard: if the run saw fewer than half of the shop's products that were active before, nothing is removed and the run is logged as suspicious. A truncated feed must not empty the catalogue.
- A product that comes back clears `removed_at`.
- **The workflow** (`.github/workflows/catalogue-import.yml`) runs on a schedule at night and can be started by hand.
  - `DATABASE_URL` is a GitHub Actions secret, as the owner accepted on 2026-11-24.
  - My call: it connects as a separate Neon role that may write only the catalogue tables, so that a leaked secret does not expose the users' projects.

### Kind

- `src/server/catalogue/kinds.ts` holds the rules as data, per shop. A rule matches the shop's category path, and may add words in the name. For example, a sofa whose name has "rohová" is `sofa_corner`; a "U" shape is `sofa_u`.
- The first matching rule wins. No match means no kind, and the product is not stored (it is counted as `unmapped`).
- Tests use real category paths and names from the fixtures.

### Sizes

- **From the feed.**
  - **Google:** `g:product_width` and `g:product_height`. `g:product_length` is a length, not a depth, and is used only for the kinds below.
  - **Heureka:** `PARAM` `Šířka` / `Hloubka` / `Výška` (and their Slovak forms `Šírka` / `Hĺbka` / `Výška`).
  - **Units:** values carry them ("55 cm", "106.4 cm") and are read with `millimetres()` from `src/server/products/sizes.ts`.
- **From the description** (`text`): `sizesFromText`, which gains the pattern "Rozměry (ŠxHxV): a x b x c cm" (Kondela). Any other unclear reading stays empty, as now.
- **From the page** (`page`): from `catalogue_page_sizes` when its status is `found`.
- **The merge, per side:** feed, then page, then description.
  - Unlike reading one page (where sources are never mixed), sides here may come from different sources: Bonami's width comes from the feed and its depth from the page. Each side keeps its own source in `size_sources`.
- **Footprint without orientation.** For beds, tables, desks, coffee tables and rugs, a shop's width and length are its two sides in no fixed order (in 7 % of Bonami's they are swapped).
  - The importer orders them by our kind's convention: the larger side goes where the larger side of that kind's preset in `items/catalogue.ts` is. A bed is `depth` 2000 by `width` 1600; a table is `width` 1400 by `depth` 800.
  - This holds only when both sides are known.
- **Which sides a kind needs.** Width and depth for everything that stands on the floor, and height for everything.
  - A product missing a needed side whose shop has readable pages (Bonami for now) goes to `catalogue_page_sizes` as `pending`.

### Reading sizes from pages (a second workflow)

- `scripts/catalogue/page-sizes.ts`, run by `.github/workflows/catalogue-page-sizes.yml` several times a day.
- It takes a portion from the `pending` rows: available products first, then the kinds where depth decides (sofas, wardrobes, shelves, chests).
- **Pace:** one request every 3 seconds, at most 1 500 pages a run, so that a run stays far below the 6-hour limit of an Actions job.
  - The first pass over about 18 000 Bonami pages takes one or two days.
  - Afterwards only new products are read: minutes a day.
  - A found size is checked again after 30 days.
- **Politeness:**
  - it sends its own User-Agent with the site's address;
  - it reads the shop's `robots.txt` and keeps to it;
  - it stops the whole run at the first 403 or 429, or a page that looks like a bot check;
  - `failed` is retried later, at most 3 times.
- **Bonami's page reader** reads the embedded JSON `"dimensions":[{"name":"Šířka","value":"240 cm"}, …]`: Šířka, Hloubka and Výška. It is a pure function with a fixture. The overall `Hloubka` of a corner sofa is the depth of its long side; other parameters, such as "Celková hloubka základní části", are left out.
- **Off switch:** the workflow does nothing when the repository variable `CATALOGUE_PAGE_SIZES` is `off`. It is on by default, because eHUB has allowed reading. It is there so that reading can stop at once if a shop asks.

## Search (server function, for B7, C3 and D)

`searchCatalogue` lives in `src/server/catalogue/search.ts`. It is called through a server function that requires sign-in, like `/api/taste`.

- **Input** (checked with Zod):
  - `market`;
  - one or more `kind`s;
  - optional `maxWidth`, `maxDepth`, `maxHeight` and `minWidth` in mm;
  - optional price range;
  - optional text, matched against the name;
  - `limit` (at most 50) and a cursor.
- **Filter:** the market, the kinds, `available`, not removed, the price.
  - Size limits apply to the sides that are known. A product with a known side over a limit is left out.
  - With size limits, a product with no known needed side is left out. A product with some needed sides unknown comes back marked, so that C3 can say "width fits, check the depth".
- **Order:**
  - with size limits, first the tier (all needed sides known; some unknown), and the cursor carries the tier;
  - then the taste score from the signed-in person's profile (`taste_profiles`), worked out in the SQL query from the profile's numbers passed as parameters;
  - products without a style tag after all tagged ones, as the owner decided;
  - then the price, from low to high. This is a placeholder until the owner chooses how taste and price weigh.
  - With no profile, the order is the price alone.
- **The taste score** is a pure function, `tasteMatch(profile, tags)`, in `src/domain/taste/`. The SQL in `search.ts` mirrors it, and a test compares the two on the same rows.
  - Its inner weights are a starting point that B7 settles: style 0.6 (the second style counts half), palette 0.2, the best of the materials 0.2.
- **Variants:** one result per `group_id`. That result is the variant that comes first by the same order among the variants that pass the filter. The other variants of the group come with it as a list of their sizes and prices.
- **Output:**
  - per result: `id`, `name`, `shop`, `price`, `currency`, `imageUrl`, sizes with sources, `kind`, tags, the score, and the variants;
  - **the affiliate link**, built at that moment (below).

## Affiliate link

- The link is built when a result is sent: the shop's `url`, wrapped in the eHUB deeplink format. The format and the owner's partner id come from configuration (Worker variables).
- It is not stored, so a change of format touches one place.
- The deeplink format comes from eHUB's guide ("Reklamní prvky"); the owner supplies it.

## What the owner supplies before the build is complete

All done (2026-11-27):
- The feed address of each shop, from eHUB's "XML feedy". Kondela's (Mergado) and Tvojregal's carry a key and are GitHub secrets.
- The eHUB deeplink format (`https://ehub.cz/system/scripts/click.php?a_aid=<partner>&a_bid=<program's banner>&desturl=<address>`), in `wrangler.jsonc`.
- A Neon role for the import (`catalogue_writer`).
- eHUB has allowed reading the pages.
- Tvojregal's feed is not in the Heureka category tree: it has its own (`Regály podľa rozmeru a série | …`) and writes sizes as bare numbers in centimetres.

## Tests

- **Parsers:** on cut-down real feeds in `src/server/catalogue/fixtures`, at least ten entries per shop. Include variants, a missing size, a decimal "cm", Kondela's description, and an unmapped category.
- **Kind rules:** real paths and names, including `sofa_corner`, `sofa_u`, beds and an unmapped one.
- **Size merge:** sources per side, the bed and table ordering, and that the page fills only missing sides.
- **Store, on PGlite:**
  - upsert;
  - removal after a full run;
  - no removal after a run that saw under half;
  - a product that comes back;
  - the pending queue.
- **Bonami's page reader:** on a saved page.
- **Search, on PGlite:**
  - market, and orderable products only;
  - the three tiers with size limits (products with no needed size left out);
  - size limits with unknown sides;
  - order by taste, with untagged products last;
  - one result per group;
  - the affiliate link;
  - refused without sign-in.

## Calls made in writing this (check them)

- **Sign-in alone protects the catalogue for now:** at most 50 results per request, and no limit per account. A limit per account needs a counter table on the free Workers plan. It is added if a shop's terms or real misuse call for it.
- **Mattresses are not taken:** they lie on a bed and do not stand on the plan.
- **The import connects as a Neon role that can write only the catalogue tables.**
- **Inner weights of the taste score** (style 0.6, palette 0.2, materials 0.2): a starting point for B7.

## What is left to the builder

- How the TypeScript scripts are run in Actions: `tsx`, or `vite-node`, which Vitest already brings. State the choice, and ask before adding a new dependency.
- Batch sizes, the exact SQL of the score, and whether name search needs `pg_trgm` (it is in Neon).
- How the run log is shown. For now, reading the table is enough.
