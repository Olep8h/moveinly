# The catalogue page as mockup B, the product view, filters by kind (review 2026-11-30, group 1)

Status: draft for the owner's review. Decisions: `docs/PLAN.md`, 2026-11-30 (the product view; seats).
Review items: `docs/reviews/2026-11-30-catalogue-review.md`, 1.1–1.3.

## Why

- The kind tiles at the top of `/catalog` are abstract shapes that read as nothing.
- Clicking a product does nothing: there is no way to see it before putting it on a plan.
- Looking for a table for 6, Oleh sees tables for 2: the size alone does not say how many it seats.

## Goals

1. `/catalog` looks like mockup B ("Подбор по месту, страница /catalog", artifact https://claude.ai/artifact/Q74kgJeVmocUf7yHmBgFwA, `project/PageFitList.dc.html`).

   The layout only: sidebar and rows. `/catalog` has no place on a plan, so no fit statuses or place choosing come with it. Where the mockup and this document differ, this document wins. (My call.)
2. A product view, the same on `/catalog` and in the editor's panel.
3. Kind-specific filters: tables by seats, sofas by seats, beds by mattress width, wardrobes by width.
4. One database migration for all new data (with the "getting started" flags of group 0.2).

## Non-goals

- No change to the search's sorts, to the panel's statuses or to the ghost.
- No reviews, ratings or stock per store; no comparing two products side by side.

## 1.1 Layout B

- **Left sidebar** (always visible from 1024 px):
  - **Kind**, as a text list grouped by room:
    - Living room: sofa, corner sofa, U sofa, sofa bed, armchair, pouf, coffee table, TV stand, bookshelf, shelf, rug;
    - Bedroom: double bed, single bed, wardrobe, nightstand, dresser;
    - Dining: dining table, round table, chair, bar stool, bench, sideboard;
    - Study: desk, office chair;
    - Hall and bath: shoe cabinet, mirror, bathroom cabinet;
    - Lighting: ceiling, pendant, floor and table lamps.

    The groups are data in one module, with a test that it holds every kind in `CATALOGUE_KINDS` exactly once.
  - **The filters**, always open:
    - price from / to;
    - colour;
    - material;
    - in stock;
    - the kind's own filter (1.3);
    - country (the market switch).

    The "Filters" button and the chips go.
- **Right:**
  - the kind as the page heading, the sorts next to it, the note under the sorts;
  - results as rows: picture, name, shop · size, old price with its label, price, "Put on a plan", "Shop ↗ · Partner link".

  The virtual list stays: rows, not a grid.
- **Narrow screens** (under 1024 px): a "Kinds and filters" button opens the sidebar as a sheet (focus kept inside, Escape closes, focus back on the button).
- The address keeps the state (`?kind=…&sort=…&…`), as today; `KindTiles` and its shapes are removed.

## 1.2 The product view

- **Where:**
  - on `/catalog`, a side sheet with its own address (`?product=<id>`): Back closes it, a link opens it;
  - in the editor's panel, the same component as a step: the panel shows the product with "Back to the list".
- **Opening** (owner, 2026-11-30): a click or Enter on a row opens the view, in the panel and on `/catalog` alike. Choosing is only the "Choose" button: Choose changes the item's size, and a stray Enter must not move furniture. The screen reader hears "Enter: details". Escape closes the view, and the focus goes back to the row.
- **Content:**
  - all pictures (up to 8), with a fixed frame and no layout shift;
  - full name, shop;
  - the variants of its group (colour or size name, price, in stock); choosing one shows it;
  - sizes, or "Size not stated";
  - price and the shop's price before the sale;
  - colour and material tags, and "Matches your style" with what matched (the palette, the material);
  - the description, plain text, folded after 6 lines;
  - "Put on a plan" (page) or "Choose" (panel);
  - "Shop ↗ · Partner link".
- **Variants** (my call): the same market, not removed; out of stock ones listed and marked.
  - Choosing a variant shows that product in the view: its own id, card, price and size.
  - In the panel, the view shows the shown product's status and ghost the way its row would: the same `placeJudge` and `catalogueGhost`, with no new ghost logic. "Choose" or "Put on a plan" takes the product shown.
- **Server:** `GET /api/catalogue/product?id=<id>`, signed in, the same rate limit (`CATALOGUE_LIMITER`), `x-owner-id`. It answers the product, its pictures, description, parameters and the variants of its group (their card fields). It is checked with Zod in the browser like the search.

## 1.3 Filters by kind

- Seats at a table (kinds `table` and `table_round` only: not desks, coffee tables or benches):
  - from a feed parameter when the shop has one (`počet osob`, `počet míst`, `počet miest`, and the like);
  - else worked out from the size (my call, tests pin it):
    - a rectangular table: 60 cm per person along each long side, both sides; under 65 cm deep, one side only;
    - the ends: one person each, only from 160 cm long and 80 cm deep;
    - a square table: 4 from 70 cm, else 2;
    - a round table: its circumference / 60 cm, rounded down.

  The filter offers "2+, 4+, 6+, 8+". Worked out numbers are shown with "≈".
- Seats on a sofa (`sofa` and `sofa_bed`): from the feed parameter (`počet míst k sezení`), else from the width with "≈" (owner, 2026-11-30): up to 175 cm 2, up to 230 cm 3, beyond 4. Corner and U sofas from the parameter only.
- A bed's mattress width: 90, 120, 140, 160, 180, 200. From the name (`160x200`), else from the bed's width less the frame (the nearest standard size within 15 cm).
- A wardrobe's width: up to 80, 80–120, 120–160, over 160 cm.
- Pure functions with tests on real titles and parameters.
- The count of how many values come from the feed and how many are worked out:
  - first on the fixtures, while planning;
  - then on the real data after the first import that follows the migration, reported to the owner.

  The worked out value ships either way: the owner accepted "≈" numbers. (My call.)
- The kind's filter is in the editor's panel too, in its filter menu: the same component, the same search field. The panel's statuses and the ghost do not change. (My call: "a table for 6" matters by a place as much as on the page.)
- Stored per product at import: `seats`, `seats_source` (`feed` or `size`), `mattress_width`. The search filters on them; a product with no value does not pass an active filter (as with colours).

## The migration

- On `catalogue_products`:
  - `images text[]` (at most 8 addresses, https only);
  - `description text` (plain text, at most 2000 characters, cut at a word);
  - `params jsonb` (name → value, at most 40 pairs, each at most 200 characters);
  - `seats smallint`, `seats_source text`, `mattress_width smallint`.
- On `account_settings`: `getting_started_dismissed boolean`, `chose_from_catalogue boolean` (group 0.2), both `not null default false`.
  - `catalogue_market` becomes nullable: a row may now exist for an account that never chose a country. `getCatalogueMarket` already reads a missing or unknown value as "not chosen".
  - Only the columns come with this plan. Writing and reading the flags is group 0.2's work. (My call.)
- **Size:** the database is 78 MB today (65 MB the products, 72 000 rows). Descriptions and pictures add about 100–120 MB, within the free plan's 512 MB, but it is the biggest growth so far. Cutting the description to 2000 characters is what keeps it there.
- Applied to production only with the owner's "yes", then the next nightly import fills it (no backfill script: the import rewrites every product it sees).

## Constraints

- Every key in `en` and `cs`.
- Motion only `transform` and `opacity`; nothing moves under reduced motion.
- The sheet and the panel step are keyboard complete.
- The product view is one component, used in both places: one file each for the view, the gallery, the variants and the description, and a `useProductView` hook.

## Left to the builder

- Exact parameter names per shop, found in the fixtures.
- The gallery's controls; the sheet's width.
- Test names and file splits.

## Sizes in bounds (owner, 2026-11-30)

- Each kind gets sane bounds for its sides at import (a sofa 60–450 cm wide, a bed 70–260 cm, and so on, as data with a test on real examples: Kondela's corner sofas written 20–34 cm wide).
- A side out of its bounds is stored as not stated ("Size not stated" when none is left), and the import's report counts such products.
- The nightly import's report also carries the database's size in MB.

## Approved

By the owner on 2026-11-30, with the two changes above (Enter opens the view everywhere; sofa seats at 175 and 230 cm).
