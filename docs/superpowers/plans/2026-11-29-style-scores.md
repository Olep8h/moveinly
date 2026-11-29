# Style scores for the whole catalogue (B6, step 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every catalogue product with a picture gets its 8 style numbers from CLIP, every night for new pictures, and the search uses them with the measured weights.

**Architecture:** A table of scores per (picture, kind, model) filled by a nightly GitHub Actions job (download, embed, write, recompute statistics); the import writes each product's picture key; the search joins the scores and works out the style part in SQL, equal to `tasteMatch` in TypeScript.

**Tech Stack:** TypeScript under `tsx`, `@huggingface/transformers` 4.3.2 (exact), Drizzle + Neon (PGlite in tests), GitHub Actions, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-style-scores-design.md` (and `2026-11-27-product-style-tags-design.md` for the style part).

## Global Constraints

- Model version string: `clip-vit-base-patch32@6b7c523/fp32/transformers-4.3.2/prompts-1` (`STYLE_MODEL` in one module); the embedder is `loadVariant` of `scripts/catalogue/style/models.ts` with variant `clip-fp32`.
- `@huggingface/transformers` pinned to exactly `4.3.2` in `package.json`.
- Weights: `TASTE_WEIGHTS = { style: 0.15, palette: 0.425, materials: 0.425 }`; neutral style part `0.5`.
- Style part: product vector = `raw` → per style `(x − mean) / sd` → minus its own mean; profile vector = styles minus their mean, length 1 (all zero → neutral); `0.5 + 0.5 · clamp(k · dot, −1, 1)`; `k = 1 / (2σ)`, σ = root mean square of product vector lengths over √7, over all `scored` rows.
- Downloads: 2 at a time per host, 500 ms between requests to one host; a temporary folder, deleted at the end. Time budget 100 minutes per run. `CATALOGUE_STYLE_SCORES=off` stops the job.
- Failed picture: tried again after 1, 2, 4 days; at most 4 attempts. Stain swatch (no white border by `photoKindOf` and `moření|morenie` in the name): `skipped`.
- The search reads one statistics row per request; without it the style part is neutral.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Branch `feat/style-scores` from `dev`. Migration and deploy only with the owner's yes.

## Review Focus

1. Before the first run (no statistics row) every taste score equals step 1's with the new weights' neutral style part, and SQL equals TS (test in Task 4).
2. A product whose picture failed or was skipped keeps the neutral style part (test in Task 4).
3. A profile whose 8 style numbers are all equal (no leaning) gives the neutral part, not NaN (test in Task 4).
4. A picture failed 4 times is not taken again; a swatch is never taken again (test in Task 2).
5. The migration applies on PGlite where `catalogue_writer` does not exist (Task 1: the existing tests migrate PGlite).

---

### Task 1: The data

**Files:** `src/db/schema.ts`; `drizzle/0003_*.sql` (generated, then the guarded GRANT appended); `scripts/catalogue/role.sql`; `src/server/catalogue/pictureKey.ts` (moved from `style/sample.ts`, which re-imports it); `store.ts` (`CatalogueRow.pictureKey`, `DATA_COLUMNS` + `picture_key`); `importShop.ts`; tests: `importShop.test.ts`.

**Interfaces:**
- Produces: `catalogueProducts.pictureKey` (`text`, nullable, indexed); tables `catalogueStyleScores` (`pictureKey`, `kind`, `model`, `status` `'scored' | 'skipped' | 'failed'`, `raw real[]` nullable, `attempts int default 0`, `nextAttemptAt timestamptz`, `scoredAt timestamptz`; primary key the first three) and `catalogueStyleStats` (`model` primary key, `mean real[]`, `sd real[]`, `k real`, `pictures int`, `updatedAt`); `pictureKey(imageUrl: string): string`.

- [ ] **Step 1: Failing test:** the first import test expects `pictureKey: '/images/fit-crop-fill/4e/29/4e29fe1345c26ea6e6ad95d4af0544ff7b03e3b3-1000x1000.jpeg'` on `bonami-cz:1910276`, and `null` for a product without a picture.
- [ ] **Step 2: Run** `pnpm vitest run src/server/catalogue/importShop.test.ts` — FAIL.
- [ ] **Step 3: Implement**; `pnpm db:generate`; append to the migration:

```sql
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'catalogue_writer') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON catalogue_style_scores, catalogue_style_stats TO catalogue_writer;
  END IF;
END $$;
```

- [ ] **Step 4: Run** `pnpm vitest run src/server/catalogue` — PASS (every test migrates PGlite, where the role does not exist).
- [ ] **Step 5: Commit** — `feat(b6): tables for style scores; the import writes picture keys`

### Task 2: Taking and recording pictures

**Files:** `src/server/catalogue/styleStore.ts`; test `styleStore.test.ts`.

**Interfaces:**
- Produces: `takeStylePending(db, model: string, limit: number, now: Date, seed: number): Promise<Array<{ pictureKey: string; kind: string; imageUrl: string; name: string }>>` (pairs of products available and not removed with a picture; no row for the model, or a `failed` row with `attempts < 4` and `nextAttemptAt <= now`; one row per pair with any of its products' address and name; random order by `md5(picture_key || kind || seed)`); `recordStyle(db, { pictureKey, kind, model, status, raw?: number[], now }): Promise<void>` (`failed`: attempts + 1, next after 1, 2, 4 days; `scored` and `skipped` final); `recomputeStyleStats(db, model): Promise<StyleStatsRow | null>` (from `scored` rows; null when none).

- [ ] **Step 1: Failing tests** (PGlite, rows from `upsertProducts`): two products sharing a picture and kind are one pair; a scored pair and a skipped pair are not taken; a failed pair is taken again only after its delay and not after 4 attempts; the order is the same for the same seed; `recomputeStyleStats` gives the mean and sd per style and `k = 1 / (2σ)` for three known rows (expected numbers written in the test from a hand computation).
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS. **Step 5: Commit** — `feat(b6): the style score queue and statistics`

### Task 3: The nightly job

**Files:** `src/server/catalogue/styleScores.ts` (`runStyleScores`, pure over dependencies); `scripts/catalogue/style-scores.ts`; `.github/workflows/catalogue-style-scores.yml`; `package.json` (`catalogue:style-scores`; pin `@huggingface/transformers` to `4.3.2`); test `styleScores.test.ts`.

**Interfaces:**
- Consumes: Task 2; `promptsFor`, `photoKindOf` (B6 step 2); `fetchImages`-like politeness (reuse `scripts/catalogue/style/images.ts`'s rules, writing to a temporary folder).
- Produces: `runStyleScores(db, deps: { model: string; embedImages(paths: string[]): Promise<Float32Array[]>; embedTexts(texts: string[]): Promise<Float32Array[]>; fetchPicture(url: string): Promise<string | null>; decode(path: string): Promise<{ pixels: Uint8Array | Uint8ClampedArray; width: number; height: number; channels: number } | null>; now(): Date; budgetMs: number; seed: number }): Promise<{ scored: number; skipped: number; failed: number }>`.

- [ ] **Step 1: Failing tests** with a stand-in embedder (vectors made from the picture's name): a picture is scored with the prompts of its kind and its raw row is centred; a swatch (white-less pixels, "moření" in the name) is skipped; a picture that fails to fetch is recorded failed; the run stops when the budget is spent and leaves the rest pending; the statistics are recomputed at the end.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement**; the script wires the real embedder and downloads; the workflow runs on `workflow_run` of "Catalogue import" (completed) and by hand, caches `.cache/b6/models` with `actions/cache`, has `timeout-minutes: 110`, and skips when `vars.CATALOGUE_STYLE_SCORES == 'off'`.
- [ ] **Step 4: Run** — PASS; `pnpm build && ! grep -rlE "onnxruntime|@huggingface" dist/server`.
- [ ] **Step 5: Commit** — `feat(b6): the nightly style score job`

### Task 4: The search and the match

**Files:** `src/domain/taste/match.ts` (+ test); `src/server/catalogue/search.ts` (+ test); `src/server/catalogue/api.ts` if it builds the tags.

**Interfaces:**
- Produces: `TASTE_WEIGHTS` as in Global Constraints; `profileStyleUnit(profile): number[] | null` (null when the styles have no spread); `productStyleVector(raw: number[], stats: { mean: number[]; sd: number[] }): number[]`; `stylePart(unit: number[] | null, vector: number[] | null, k: number): number`; `ProductTags.styleVector: number[] | null`; `tasteMatch(profile, tags, k = 0): number`.

- [ ] **Step 1: Failing tests:** `stylePart` is 0.5 for a null vector, a null unit, or a zero vector; it is clamped to [0, 1]; `tasteMatch` uses 0.15 / 0.425 / 0.425; in search, rows with and without scores, with and without a statistics row, and a flat profile — the SQL score equals `tasteMatch` to 6 decimals; a product whose style matches the profile ranks above an equal one without scores.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** (the SQL writes out the 8 products and sums; profile unit and `k` go in as numbers; the statistics row is read first). **Step 4: Run** — PASS.
- [ ] **Step 5:** `CLAUDE.md` (catalogue bullet, commands), roadmap B6 status, the decision log; `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`. **Commit** — `feat(b6): the search sorts by style scores with the measured weights`

After the owner's yes: `pnpm db:migrate`, push, deploy, one run of the job by hand.
