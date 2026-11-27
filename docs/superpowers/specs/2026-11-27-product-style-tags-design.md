# Style, palette and material tags for catalogue products (B6)

Status: for the owner's approval, 2026-11-27 (questions of the builder check answered). Roadmap: B6 in `docs/plans/2026-11-24-phase-3b-roadmap.md`.
Builds on the catalogue data (`docs/superpowers/specs/2026-11-27-catalogue-data-design.md`) and the taste quiz (`docs/superpowers/specs/2026-11-24-taste-quiz-design.md`).

## Intent

A person took the taste quiz; their profile is numbers over 8 styles, 5 palettes and 10 materials (`src/domain/taste`).
The catalogue search sorts products by how well they suit that profile (taste sorts, never filters). For that, every product needs the same kind of numbers.
Today the columns exist and are empty: every product sorts as "untagged".

Why this matters: the catalogue has 71 853 products in 6 shops. Without taste, the order is by price only, and a person who likes Japandi sees the cheapest chipboard first.

## Goals

- Every product gets a palette and materials from the shop's own words (colour and material fields), by rules.
- Every product with a picture gets **scores over all 8 styles** from a free image-and-text model, run offline.
- The search sorts by the match of these numbers with the profile; the weight of the style part is set by a measurement, not guessed.
- A style **label** is shown to a person only where the scores are confident; the threshold comes from the measurement.
- Nothing slows the search: the model never runs at request time.

## Non-goals

- The catalogue interface (B8). This work only fills data and changes the sort.
- The weight of taste against price (B7, decided later from compared options).
- Decor and products that do not stand on the plan.
- A per-person image search (comparing product pictures with the quiz photos a person liked). It is **measured** here as an experiment; building it would be a separate decision.

## Anti-goals

- A confident wrong label shown to a person (the owner's rule from 2026-11-22: an empty field is better than a wrong one).
- One style winning everywhere because the model prefers a word.
- Anything paid. A model or numbers that differ between the measurement and production.
- Hammering a shop's image server.

## Constraints

- Cloudflare Workers free plan: 10 ms of CPU per request. The search may only do arithmetic on stored numbers.
- GitHub Actions free runners (CPU only) for anything heavy, as the import already does.
- Images: Bonami serves only 1000×1000 JPEG (about 50 KB; smaller sizes answer 404). Kondela and Nejlevnějšínábytek serve originals of about 1 MB. Bonami.cz and .sk share pictures; so do Kondela CZ and SK.
  About 47 000 distinct pictures, of which about 20 000 large: the first pass spreads over several nights.
- Colour is in the feed for 100 % of Bonami and Kondela products, 83 % of Nejlevnějšínábytek, 0 % of Tvojregal; materials for 87-98 %.

## Approaches

1. **One style label per product** (by word rules or by the model's top style), as the columns were first laid out. Simple, but forces a choice between "empty" and "best guess" on ambiguous products, and a grey sofa gets a label it does not deserve.
2. **Scores over all 8 styles (chosen by the owner).** The model gives 8 numbers; they are normalised; the sort uses their agreement with the profile's 8 numbers. An ambiguous product has flat scores and barely moves the order, so ambiguity needs no special rule and no "empty" state. A label is shown only above a confidence threshold.
3. **Compare the product picture with the quiz photos the person liked**, no style labels at all. Simplest idea, but the quiz shows rooms and the products are mostly on a white background; the model may match them poorly, and the search would need per-person vector maths. Measured as an experiment only.

The owner picked 2, with 3 measured on the same labelled products.

## Decided by the owner

- Scores over 8 styles, not one label (2026-11-27).
- Normalise twice: per product (subtract the product's own mean) and per style over the whole catalogue (subtract the style's mean, divide by its spread), so no style wins everywhere. The profile is normalised the same way, so the scales agree.
- Prompts: 3-5 English phrasings per style, with the product's kind ("a Japandi style sofa", "a sofa in a Japandi interior"); the text embeddings of a style are averaged.
- Measurement on 150-200 products labelled by the owner, spread evenly over kinds of furniture and shops (not random). The owner labels style (one or two) and palette. Palette labels check the rules; they are a separate number in the report.
- The measure is "the owner's style is among the model's two best". The weight of style follows it, judged on the **lower end of the Wilson interval at the 80 % level** (so the rule is exact and accounts for the sample size):
  - lower end **≥ 75 %**: style 1/3, palette 1/3, materials 1/3;
  - **50-75 %**: style 0.15, palette 0.425, materials 0.425;
  - **< 50 %**: style 0, palette 0.5, materials 0.5.
- A product without style scores (no picture, not reached yet by the first pass, or before the measurement) gets a **neutral style part** and is sorted by palette and materials like any other. This **replaces** the B2 decision "products without a style tag go last": otherwise half the catalogue would sit at the bottom while the first pass runs.
- Palette and materials enter the sort **at once**, before the measurement; until it is done the style weight is 0 (the third tier).
- Photo type: white background ("packshot") or a room ("interior"), detected from the picture; results are reported per type.
- The same model, by name and revision, in the measurement and in production. CLIP and SigLIP are both measured; full and quantised versions are both measured, and production takes the one that is not worse.
- Runtime: Node with `@huggingface/transformers` (ONNX), under `tsx` like the other catalogue scripts (owner's choice of 2026-11-27 over Python `open_clip`). `onnxruntime-node` only in devDependencies (or a separate package for scripts); the Worker build must not include it.
- In Actions the model is cached (`actions/cache`). Pictures are downloaded with limited concurrency and pauses per host; processed products are remembered by id and picture hash, so a picture is not fetched twice.
- Store the 8 numbers as `real[]` or `smallint` ×1000 (no float16 in Postgres); speed is the same.

## Design

### 1. Palette and materials by rules

- Pure functions in `src/server/catalogue/` map the shop's colour and material words (Czech, Slovak, the shop's own spellings seen in the feeds) to our `PaletteId` and `MaterialId`s. Rules are data (word lists), as the kind rules are.
- Palette: one palette per product from its colour words (several colours: the rule list decides which wins; "barevná"/"farebná" or three or more colours is `colourful`). No colour, no palette.
- Materials: every material word that maps; wood is `light-wood` or `dark-wood` when the colour says so (light, natural / dark, walnut, wenge), otherwise `wood`; chipboard, MDF and veneer count as `wood` only when the colour names a wood (a decor), else nothing.
- They run in the nightly import, for every product, so they are always current. `tag_source` stays `rules` for these.

### 2. Style scores

- **Model input:** the product's main picture. **Text side:** for each style 3-5 English prompts that include the product's kind noun (`sofa`, `bed`, `lamp`…; a table from kind to noun). The prompts and the model are fixed in one module, with a version string.
- **Raw scores:** cosine similarity of the image with each style's averaged text embedding: 8 numbers.
- **Per product:** subtract the product's own mean of the 8.
- **Per style over the catalogue:** for each style, its mean and spread over all scored products are kept in a small table (one row per model version); the search uses `(raw − mean) / spread`. Recomputed at the end of each nightly run; the stored raw numbers never need rewriting when the statistics move.
- **Scale:** a single factor (a "temperature") turns the normalised numbers into the range the match uses; chosen in the measurement.
- **Photo type:** from the picture's border: the share of near-white pixels along the edges above a threshold makes it a packshot. Stored with the scores. Whether interior photos get a lower weight is decided from the measurement.
- **Stored per product:** the 8 raw centred scores, the photo type, the picture's hash, the model version. A product whose picture hash is unchanged is not processed again; a product with a new picture is.
- **Shown label:** `style` (and `second_style`) are set only where the best normalised score is above the confidence threshold from the measurement; otherwise null. These columns now mean "the label we show", not "the input to the sort".

### 3. The match

- `tasteMatch` (`src/domain/taste/match.ts`) and the search SQL change together, as now (a test keeps them equal):
  - style part: agreement of the profile's normalised 8 numbers with the product's normalised 8 numbers (a dot product, scaled into 0..1);
  - palette and materials parts: as now, from the rule tags;
  - weights: from the measurement tier (above); until the measurement, style 0;
  - a product without scores has the neutral style part 0.5 (no null score, nothing sorts last for lack of a style).
- **The style part, exactly** (the owner asked for one definition shared by code and SQL):
  - profile: its 8 style numbers centred (minus their mean) and scaled to length 1, so only its direction counts;
  - product: its 8 normalised scores (per product, then per style over the catalogue) centred, length kept: the length is the confidence, so an ambiguous product stays small;
  - `style part = 0.5 + 0.5 · clamp(k · (profile · product), −1, 1)`, with `k` set so the style part's spread over the catalogue equals the palette part's;
  - **neutral = 0.5 exactly**: a product without scores, and a perfectly flat one. (A plain cosine was considered: it would give a flat product the same pull as a clear one, since it drops the length; so the length is kept on the product side.)
- **A missing palette or material** (no colour or material words in the feed: all of Tvojregal, 17 % of Nejlevnějšínábytek) gives a neutral part as well: the mean of the profile's palette numbers, or of its material numbers, not 0. Gaps in a feed do not push a product down.
- Cost in SQL: 8 multiplications and additions per row on top of what the query does now.

### Order of work

1. Palette and materials by rules in the import, the match without the null rule, style weight 0. Shipped on its own.
2. The measurement (below) and the owner's decision.
3. Production style scores and the measured weights.

### 4. The measurement

- **Sample:** 200 products: products that can be ordered, with a picture, one per group of variants; spread evenly over kind groups (sofas, beds, tables, chairs, storage, lighting, rugs, other) and over shops in proportion, and over photo types as they come. A fixed seed, so it can be redrawn the same way. Committed as a file.
- **Labelling page:** local only, started by a script (`pnpm catalogue:label`): the picture, name and shop; buttons for 1-2 styles, "cannot tell", and the palette. Answers are written to a JSON file in the repo after each product, so the owner can stop and continue. Keyboard first (number keys), as the owner will label 200 in one sitting.
- **Runs:** CLIP and SigLIP, each full and quantised (4 variants, names and revisions pinned), on the 200 labelled products, plus about 2 000 random products only to estimate the per-style statistics. A word-rule baseline for style (for example "ratan" to boho) as the earlier decision asked. The experiment of approach 3: the product picture against the quiz photos of each style.
- **Report** (committed under `docs/reviews/`): per variant, the "owner's style among the two best" rate overall, per photo type and per kind group, with the Wilson interval at the 80 % level (the owner's point: ±7-10 % at this size); the confidence threshold for showing a label and how many products it would label; palette rule accuracy; materials coverage; time per picture. The owner reads it and decides the model and the weight tier.

### 5. Production scoring (after the owner's decision)

- `scripts/catalogue/style-scores.ts`, run nightly in GitHub Actions after the import (its own workflow, like page reading). It takes products without scores for the current model, or whose picture changed, available ones first; deduplicates by picture address (Bonami CZ/SK, Kondela CZ/SK share pictures); downloads with limited concurrency and a pause per host; stops at a time budget; then recomputes the per-style statistics.
- The writes use the `catalogue_writer` role (grants extended to new tables).
- A switch like `CATALOGUE_PAGE_SIZES=off` stops it.

### 6. Data changes

- `catalogue_products`: the 8 scores, the photo type, the picture hash, the model version (new columns; a migration).
- A table of per-style statistics per model version.
- `style`, `second_style` keep their names and become the shown label.

## Calls made in the design (accepted by the owner, 2026-11-27)

- **A hit:** the model's two best styles contain any of the owner's one or two styles. "Cannot tell" answers are left out of the rate; their number is in the report.
- **The scale ("temperature")** is set so that the style part's spread over the catalogue equals the palette part's: then the weights mean what they say.
- **Per-style statistics:** the report measures both whole-catalogue and per-kind normalisation (a model may lean rugs to boho or armchairs to mid-century, so within one search one style would win everywhere); production takes the more accurate. The statistics table is keyed by model version and, if per kind wins, by kind.
- **A shown label** (rule tightened by the owner): the threshold is the lowest score at which the shown labels on the owner's products are right with the lower end of the Wilson interval (80 %) at **90 % or more**, and at least **30** labels are shown; if no threshold meets both, no labels are shown. A label is right when it is one of the owner's styles. A second label is shown only if it is above the same threshold.

## What is left to the builder

- Exact prompts, word lists, the border-whiteness threshold, the kind-to-noun table.
- How the labelling page is served (a tiny local server writing the JSON file is enough).
- Concurrency and pause values per host, the time budget, batch sizes.
- `real[]` or `smallint[]` for the scores.

