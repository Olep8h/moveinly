# Style scores for the whole catalogue (B6, step 3)

Status: for the owner's approval, 2026-11-29 (builder check answered; the calls are listed below). Builds on `docs/superpowers/specs/2026-11-27-product-style-tags-design.md` (steps 1-2) and the measurement report `docs/reviews/2026-11-28-b6-style-measurement.md`.

## Intent

The measurement chose the model and the weight (owner, 2026-11-29): CLIP base fp32 (`Xenova/clip-vit-base-patch32` @ `6b7c523703ae26e39be4b03774966f8571c7f523`), per-style normalisation over the catalogue, style weight 0.15 with palette and materials 0.425 each, no style labels shown.
This step gives every product with a picture its 8 style numbers, every night for new pictures, and makes the search use them.

## Goals

- A nightly job scores pictures not scored yet by the current model; a picture shared by two shops (Bonami CZ and SK, Kondela CZ and SK) is scored once.
- The per-style statistics and the scale `k` are worked out from the scored catalogue after each run.
- The search's taste score uses the style part as defined in the design of steps 1-2 (repeated below), with the measured weights. `tasteMatch` and the SQL stay equal (the test that checks it stays).
- A product without scores keeps the neutral style part 0.5, so the first nights, when only part of the catalogue is scored, push nothing down.

## Non-goals

- Style labels shown to a person: none met the threshold (owner, 2026-11-29). `style` and `second_style` stay null.
- Palette by the picture (owner kept it by the words, 2026-11-29).
- The interface (B8).

## Anti-goals

- A different model, revision or library version than the measurement's: the measured numbers would say nothing about production.
- Hammering the shops' image servers; downloading gigabytes on every run.
- A slower search: the Worker has 10 ms of CPU per request.

## Constraints

- GitHub Actions free runners, CPU only; a run within 120 minutes.
- About 47 000 distinct pictures; about 20 000 of them from Kondela and Nejlevnějšínábytek at about 1 MB each. The first pass takes several nights; later nights only new pictures (a few hundred).
- Downloads as in the measurement: two at a time per host, half a second between requests to one host.

## Approaches

1. **Scores in columns of `catalogue_products`.** Simple joins, but a picture shared by two shops is stored and scored twice, and the nightly import rewrites rows.
2. **A table of scores per picture and kind (chosen, my call).** `catalogue_style_scores`, key = the picture's address without its host (as the measurement's sample used), the product's kind (the prompts name it: "a Japandi style sofa") and the model version. `catalogue_products` gets `picture_key`, written by the import. Shared pictures of the same kind (Bonami CZ and SK, Kondela CZ and SK) are scored once; a product whose kind changes, or a new model version, gets new rows.
3. **Scores computed in the Worker on request.** Ruled out: no model fits in 10 ms of CPU.

## Design

### Data

- `catalogue_products.picture_key text` (the image address's path; the import writes it; no index: every lookup goes from a product to the scores' primary key).
- `catalogue_style_scores`: `picture_key`, `kind`, `model` (a version string: model id, revision, dtype, library version, prompt version), `status` (`scored`, `skipped`: a stain swatch, never tried again for this model; `failed`: the picture could not be fetched or decoded), `raw` (`real[]`, 8 numbers in `STYLE_IDS` order, the raw cosines minus their mean; null unless scored), `attempts`, `next_attempt_at`, `scored_at`; primary key (`picture_key`, `kind`, `model`). A failed picture is tried again after 1, 2 and 4 days, at most 4 times, as page reading does; only `scored` rows join the search and the statistics.
- `catalogue_style_stats`: `model` (primary key), `mean real[8]`, `sd real[8]`, `k real`, `products int`, `updated_at`. One row per model version.
- The `catalogue_writer` role gets SELECT, INSERT, UPDATE, DELETE on the two new tables **in the migration itself**, guarded so it does nothing where the role does not exist (PGlite tests, development branches); `scripts/catalogue/role.sql` lists them too for a fresh setup (my call: the owner runs nothing by hand).
- One migration.

### The nightly job

- `scripts/catalogue/style-scores.ts` in its own workflow, after the import (a schedule an hour later; it also runs by hand). `CATALOGUE_STYLE_SCORES=off` stops it, like page reading.
- It takes (picture key, kind) pairs of products that can be ordered and are not removed, with no row for the current model (or a failed row due again), **in random order** (my call: the first nights score a random part of the catalogue, so the statistics worked out from it are not skewed toward some kinds).
- It downloads in a temporary folder (deleted at the end), embeds in batches of 16, writes the scores, and stops at a time budget (90 minutes, inside the job's 110-minute timeout), leaving the rest for the next night.
- After the run: recompute `catalogue_style_stats` for the model from all its `scored` rows, each (picture, kind) once.
- The model is cached between runs (`actions/cache`); the library version is pinned exactly (`@huggingface/transformers` 4.3.2), as the review of step 2 asked.
- Stain swatches (a picture that is a square of wood texture: no white border and "moření" / "morenie" in the name) are recorded as `skipped` and get no score: the style part stays neutral for them.

### The style part (from the design of steps 1-2, exact)

- Product vector: `raw` → per style `(x − mean) / sd` → minus its own mean. Length kept: it is the confidence.
- Profile vector: the profile's 8 style numbers minus their mean, scaled to length 1.
- `style part = 0.5 + 0.5 · clamp(k · (profile · product), −1, 1)`; 0.5 without scores.
- `k` (my call, the spec left it to the builder): set so that the style part's spread over the catalogue matches the palette part's. In practice `k = 1 / (2σ)`, where σ is the spread of a product vector's projection on one direction, worked out from the stored scores (the root mean square of the vectors' lengths over √7). A product two spreads out then reaches the end of the range.
- Weights: style 0.15, palette 0.425, materials 0.425 (`TASTE_WEIGHTS`).

### Search

- `searchProducts` joins `catalogue_style_scores` on `picture_key` and `kind` for the current model, `status = 'scored'`, and reads the model's statistics once per request (one small row). Without a statistics row (before the first run) the style part is neutral for every product.
- The style part in SQL: 8 products and sums written out per style; the profile's unit vector and `k` go in as numbers, as the palette's values do now. `tasteMatch` gets the product's normalised vector (or null) and gives the same number (the existing test, with rows with and without scores).

## Order of work

1. The data (migration, `picture_key` in the import, role grants).
2. The nightly job and its workflow (tested on PGlite with a stand-in embedder; one real run by hand).
3. The statistics and `k` after each run.
4. The search and `tasteMatch` with the style part and the measured weights.

## What the owner does

- Says yes to `pnpm db:migrate`, the push and the deploy, when the work is ready.
- Nothing else: the workflow uses the existing `CATALOGUE_DATABASE_URL`.

## Left to the builder

- The exact priority order of kinds; batch and time-budget values; how the stand-in embedder for tests is made.
