# Style measurement (B6, step 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Measure how well CLIP and SigLIP (full and quantised) find the owner's style of a product from its picture, so the owner can choose the model and the style weight.

**Architecture:** Pure maths and rules in `src/server/catalogue/style/` (tested); three local scripts in `scripts/catalogue/style/`: draw the samples from the catalogue, serve a labelling page for the owner, and run the models and write the report. Nothing runs in the Worker or in GitHub Actions in this step.

**Tech Stack:** TypeScript under `tsx`, `@huggingface/transformers` 4.x (ONNX, devDependency), Neon (read only), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-27-product-style-tags-design.md` (sections "Decided by the owner", "Calls made in the design", Design 2 and 4).

## Global Constraints

- Models, pinned (the same names and revisions go to production in step 3):
  - `clip-fp32`, `clip-q8`: `Xenova/clip-vit-base-patch32` @ `6b7c523703ae26e39be4b03774966f8571c7f523`, dtype `fp32` / `q8`;
  - `siglip-fp32`, `siglip-q8`: `Xenova/siglip-base-patch16-224` @ `4649052661e53c7000355844105f8a1792088239`, dtype `fp32` / `q8`.
- `@huggingface/transformers` only in devDependencies; `pnpm build` output must not contain `onnxruntime` or `@huggingface`.
- A hit: the model's two best styles contain any of the owner's one or two styles. "Cannot tell" is left out of the rate and counted.
- Wilson lower bound at the 80 % level: `z = 1.2816`. Tiers: lower ≥ 0.75 → style ⅓, palette ⅓, materials ⅓; 0.50-0.75 → 0.15 / 0.425 / 0.425; < 0.50 → 0 / 0.5 / 0.5.
- Shown label: lowest score whose shown labels are right with Wilson lower ≥ 0.90 and at least 30 shown; else no labels. Its quality is reported by **two-fold cross-validation** (owner, 2026-11-27): the labelled products split in two halves by the seed; the threshold fitted on one half is checked on the other and back; the report gives the checked figure. `k` is not fitted on the labels at all: it comes from the catalogue's spread (style part spread = palette part spread).
- The labelling page shows **only the picture and the kind of furniture** (the model sees the same); the name and shop are hidden, `n` shows them. Products come **shuffled** with the seed, not group by group (owner, 2026-11-27).
- Every figure in the report states the number of answers it rests on (after "cannot tell" is left out).
- Product vector: raw cosines → minus the product's mean → per style `(x − mean) / sd` over the statistics sample → minus the product's mean again.
- Pictures: at most 2 downloads at a time per host, 500 ms between requests to one host, cached by URL hash in `.cache/b6/images/` (git-ignored); a picture that fails is left out and counted.
- Samples are drawn with a fixed seed (`20261127`) and committed.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Branch `feat/style-measurement` from `dev`.

## Review Focus

1. A product whose picture cannot be fetched or decoded is left out of every rate and counted in the report, not a crash (Task 6 run; `fetchImages` returns failures).
2. Labels that are all "cannot tell", or an empty group, give a rate of "—" and a lower bound of 0, never NaN (test in Task 2: `wilsonLower(0, 0)`).
3. Two owner styles: a hit when either is in the top two (test in Task 2).
4. Fewer than 30 confident products: no threshold, no labels (test in Task 2).
5. The owner stops labelling and starts again: answers are kept and the page opens at the first unlabelled product (test in Task 5).

---

### Task 1: The dependency and a smoke run of the four variants

**Files:**
- Modify: `package.json` (devDependency `@huggingface/transformers@^4.3.2`; scripts below), `.gitignore` (`.cache/`)
- Create: `scripts/catalogue/style/models.ts`, `scripts/catalogue/style/smoke.ts`

**Interfaces:**
- Produces: `VARIANTS: readonly Variant[]` with `Variant = { id: 'clip-fp32' | 'clip-q8' | 'siglip-fp32' | 'siglip-q8'; model: string; revision: string; dtype: 'fp32' | 'q8' }`; `loadVariant(variant): Promise<Embedder>`; `Embedder = { images(paths: string[]): Promise<Float32Array[]>; texts(texts: string[]): Promise<Float32Array[]> }`, every vector L2-normalised. CLIP uses the library's CLIP vision and text models with projection; SigLIP its SigLIP vision and text models (text padded to `max_length`, as SigLIP needs).

- [ ] **Step 1:** `pnpm add -D @huggingface/transformers@^4.3.2`; add `.cache/` to `.gitignore`.
- [ ] **Step 2:** Write `models.ts` and `smoke.ts` (`pnpm catalogue:style-smoke`): for each variant, embed `public/quiz/` photo `scandinavian-pexels-9565782-640.webp` and the texts "a living room with a sofa", "a car on a road"; print the dimension and both cosines.
- [ ] **Step 3: Run** `pnpm catalogue:style-smoke`. Expected: 4 lines; for every variant the room text scores higher than the car text.
- [ ] **Step 4: Check the Worker build** `pnpm build && ! grep -rlE "onnxruntime|@huggingface" dist/server` — Expected: no file listed.
- [ ] **Step 5: Commit** — `chore(b6): the image and text models for the style measurement`

### Task 2: The maths

**Files:**
- Create: `src/server/catalogue/style/styleMath.ts`
- Test: `src/server/catalogue/style/styleMath.test.ts`

**Interfaces:**
- Produces: `wilsonLower(hits: number, n: number, z = 1.2816): number`; `centre(row: number[]): number[]`; `styleStats(rows: number[][]): { mean: number[]; sd: number[] }` (population sd; an sd of 0 becomes 1); `productVector(raw: number[], stats): number[]` (the Global Constraints chain); `topTwo(row: number[]): StyleId[]` (indices in `STYLE_IDS` order); `isHit(owner: StyleId[], top: StyleId[]): boolean`; `tierOf(lower: number): { style: number; palette: number; materials: number }`; `labelThreshold(items: Array<{ score: number; right: boolean }>, minShown = 30, target = 0.9): { threshold: number; shown: number; lower: number } | null`; `crossValidated(items, seed): { folds: Array<{ threshold: number | null; shown: number; right: number }>; shown: number; right: number; lower: number }` (two halves by the seed; each half's threshold checked on the other; totals over both checks; `lower` is `wilsonLower(right, shown)`, 0 when nothing was shown).

- [ ] **Step 1: Write the failing tests**

```ts
it('Wilson lower bound at 80 %', () => {
  expect(wilsonLower(150, 200)).toBeCloseTo(0.7088, 3)
  expect(wilsonLower(40, 40)).toBeCloseTo(0.9553, 3)
  expect(wilsonLower(0, 0)).toBe(0)
})
it('a product vector is centred twice and scaled per style', () => {
  const stats = styleStats([[1, 2, 3, 4, 5, 6, 7, 8], [3, 2, 1, 4, 5, 6, 7, 8]])
  const v = productVector([1, 2, 3, 4, 5, 6, 7, 8], stats)
  expect(v.reduce((a, b) => a + b, 0)).toBeCloseTo(0)
  // columns 2-8 have no spread: their sd counts as 1, not a division by 0
  expect(v.every(Number.isFinite)).toBe(true)
})
it('the two best styles, and a hit when either owner style is among them', () => {
  expect(topTwo([0, 5, 1, 0, 0, 0, 0, 4])).toEqual(['japandi', 'rustic'])
  expect(isHit(['boho', 'rustic'], ['japandi', 'rustic'])).toBe(true)
  expect(isHit(['boho'], ['japandi', 'rustic'])).toBe(false)
})
it('tiers by the lower bound', () => {
  expect(tierOf(0.75)).toEqual({ style: 1 / 3, palette: 1 / 3, materials: 1 / 3 })
  expect(tierOf(0.6)).toEqual({ style: 0.15, palette: 0.425, materials: 0.425 })
  expect(tierOf(0.49)).toEqual({ style: 0, palette: 0.5, materials: 0.5 })
})
it('the label threshold needs 30 shown and a lower bound of 0.9', () => {
  const right = (n: number, from: number) =>
    Array.from({ length: n }, (_, i) => ({ score: from - i * 0.01, right: true }))
  expect(labelThreshold(right(20, 1))).toBeNull()
  expect(labelThreshold(right(40, 1))).toMatchObject({ shown: 40, threshold: 1 - 39 * 0.01 })
  const mixed = [...right(35, 1), ...Array.from({ length: 10 }, (_, i) => ({ score: 0.5 - i * 0.01, right: false }))]
  const found = labelThreshold(mixed)
  expect(found?.shown).toBeGreaterThanOrEqual(35)
  expect(found?.lower).toBeGreaterThanOrEqual(0.9)
})
it('cross-validation checks each half's threshold on the other half', () => {
  const items = Array.from({ length: 120 }, (_, i) => ({ score: 1 - i / 120, right: i < 90 }))
  const result = crossValidated(items, 20261127)
  expect(result.folds).toHaveLength(2)
  expect(result.shown).toBe(result.folds[0].shown + result.folds[1].shown)
  expect(result.lower).toBeCloseTo(wilsonLower(result.right, result.shown))
  // too few to fit anything: nothing shown, lower 0
  expect(crossValidated(items.slice(0, 20), 1)).toMatchObject({ shown: 0, lower: 0 })
})
```

- [ ] **Step 2: Run** `pnpm vitest run src/server/catalogue/style/styleMath.test.ts` — Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** Wilson: `(p + z²/2n − z·√(p(1−p)/n + z²/4n²)) / (1 + z²/n)`, `0` when `n = 0`. `labelThreshold`: sort by score descending, take the largest prefix of at least `minShown` whose lower bound reaches `target`; its last score is the threshold.
- [ ] **Step 4: Run** — Expected: PASS. **Step 5: Commit** — `feat(b6): the maths of the style measurement`

### Task 3: Prompts, the word baseline, the photo type

**Files:**
- Create: `src/server/catalogue/style/stylePrompts.ts`, `styleWords.ts`, `photoKind.ts`
- Test: one `*.test.ts` beside each

**Interfaces:**
- Produces: `STYLE_NAMES: Record<StyleId, string>` (`Scandinavian`, `Japandi`, `minimalist`, `mid-century modern`, `industrial`, `bohemian`, `classic`, `rustic`); `KIND_NOUN: Record<string, string>` (every kind any rule in `kinds.ts` names; `sofa_bed` → `sofa bed`, `sofa_corner` → `corner sofa`, `table_round` → `round dining table`…); `promptsFor(style: StyleId, kind: string): string[]` from the 4 templates `a {style} style {noun}`, `a {noun} in a {style} interior`, `{style} {noun}`, `a photo of a {style} {noun}`; `styleFromWords(name: string, materials: string[]): StyleId[]`; `photoKindOf(pixels: Uint8Array | Uint8ClampedArray, width: number, height: number, channels: number): 'packshot' | 'interior'` (border band 2 % of each side, at least 2 px; near-white when R, G and B ≥ 235; packshot when the share of near-white border pixels ≥ 0.6).

- [ ] **Step 1: Write the failing tests**

```ts
// stylePrompts
expect(promptsFor('japandi', 'sofa')).toContain('a Japandi style sofa')
expect(promptsFor('mid-century', 'sofa_corner')).toContain('a corner sofa in a mid-century modern interior')
for (const rules of Object.values(RULES)) for (const rule of rules) if (rule.kind) expect(KIND_NOUN[rule.kind]).toBeTruthy()
// styleWords (Czech and Slovak names and materials)
expect(styleFromWords('Ratanové křeslo Boho', [])).toEqual(['boho'])
expect(styleFromWords('Industriální regál z kovu a dřeva', ['kov'])).toEqual(['industrial'])
expect(styleFromWords('Skandinávská pohovka', [])).toEqual(['scandinavian'])
expect(styleFromWords('Retro komoda', [])).toEqual(['mid-century'])
expect(styleFromWords('Šedá pohovka 200 cm', ['látka'])).toEqual([])
// photoKind
const white = new Uint8Array(100 * 100 * 3).fill(255)
expect(photoKindOf(white, 100, 100, 3)).toBe('packshot')
const dark = new Uint8Array(100 * 100 * 3).fill(60)
expect(photoKindOf(dark, 100, 100, 3)).toBe('interior')
// a dark object in the middle of a white picture is still a packshot
const object = white.slice(); for (let y = 30; y < 70; y++) for (let x = 30; x < 70; x++) object.fill(20, (y * 100 + x) * 3, (y * 100 + x) * 3 + 3)
expect(photoKindOf(object, 100, 100, 3)).toBe('packshot')
```

- [ ] **Step 2: Run** `pnpm vitest run src/server/catalogue/style` — Expected: FAIL.
- [ ] **Step 3: Implement.** Word baseline, at most two styles, word beginnings at the start of a word: boho `ratan`, `proutí`, `prútie`, `macramé`, `makramé`, `boho`; industrial `industri`, `loft`; scandinavian `skandináv`, `škandináv`, `nordic`; mid-century `retro`, `mid-century`, `60.`; classic `chesterfield`, `zámeck`, `barok`, `klasick`; rustic `rustik`, `venkov`, `vidiec`, `provence`; japandi `japandi`, `wabi`; minimal `minimal`.
- [ ] **Step 4: Run** — Expected: PASS. **Step 5: Commit** — `feat(b6): prompts, word baseline and photo type`

### Task 4: The samples

**Files:**
- Create: `src/server/catalogue/style/sample.ts` (pure), `scripts/catalogue/style/sample.ts`
- Test: `src/server/catalogue/style/sample.test.ts`
- Modify: `package.json` (`catalogue:style-sample`)

**Interfaces:**
- Produces: `KIND_GROUP: Record<string, KindGroup>` with `KindGroup = 'sofas' | 'beds' | 'tables' | 'chairs' | 'storage' | 'lighting' | 'rugs' | 'other'`; `Candidate = { id: string; groupId: string | null; shop: string; kind: string; name: string; imageUrl: string; colour: string | null; materials: string[]; palette: string | null }`; `drawSample(candidates: Candidate[], size: number, seed: number): Candidate[]` (one per variant group; even over the 8 kind groups; within a kind group, over shops in proportion to their counts, largest remainder; a short group gives all it has and the rest is filled from the others; seeded PRNG mulberry32; the result is **shuffled** with the same PRNG, so kind groups are mixed); `drawRandom(candidates, size, seed)` (one per variant group). Files `data/b6/sample.json` (200) and `data/b6/stats-sample.json` (2000), arrays of `Candidate`.

- [ ] **Step 1: Write the failing tests:** 200 from enough candidates gives 25 per kind group; no two share a `groupId`; the same seed gives the same ids in the same order, another seed other ids; with only 5 rugs, 5 rugs and 200 in all; the order is mixed: the first 25 hold at least 4 kind groups.
- [ ] **Step 2: Run** — Expected: FAIL. **Step 3: Implement** `drawSample`, `drawRandom`; the script reads products that can be ordered, are not removed and have a picture (`DATABASE_URL`, read only) and writes both files.
- [ ] **Step 4: Run** the tests (PASS), then `pnpm catalogue:style-sample` — Expected: `data/b6/sample.json` with 200, `stats-sample.json` with 2000.
- [ ] **Step 5: Commit** (with both files) — `feat(b6): the measurement samples`

### Task 5: The labelling page

**Files:**
- Create: `src/server/catalogue/style/labels.ts` (pure), `scripts/catalogue/style/label.ts` (a `node:http` server on `127.0.0.1:4317` with one inline HTML page)
- Test: `src/server/catalogue/style/labels.test.ts`
- Modify: `package.json` (`catalogue:label`)

**Interfaces:**
- Produces: `Label = { id: string; styles: StyleId[]; cannotTell: boolean; palette: PaletteId | null }` (zod `labelSchema`: 0-2 distinct styles, none when `cannotTell`); `withAnswer(labels: Label[], answer: Label): Label[]` (replaces by id, keeps order of the sample); `firstUnlabelled(sample: { id: string }[], labels: Label[]): number` (`sample.length` when all are done). File `data/b6/labels.json`, written after every answer.

- [ ] **Step 1: Write the failing tests:** an answer replaces the earlier answer for the same id; three styles or a style with `cannotTell` are refused by `labelSchema`; after answers for the first two of five, `firstUnlabelled` is 2; with all five, 5.
- [ ] **Step 2: Run** — Expected: FAIL. **Step 3: Implement** the pure part, then the server: `GET /` the page, `GET /state` the sample with labels, `POST /answer` (validated) writes the file. The page shows the picture large and the kind of furniture (its English and Czech catalogue name); the name and shop are hidden until `n` is pressed (and hidden again on the next product). Keys: `1`-`8` toggle a style (in `STYLE_IDS` order, at most 2), `0` cannot tell, `q` `w` `e` `r` `t` the palette (in `PALETTE_IDS` order), `Enter` save and next, `Backspace` previous; a progress line "37 / 200". Labels in English with the Czech style names from `messages/cs.json`.
- [ ] **Step 4: Run** the tests (PASS), start `pnpm catalogue:label`, answer two products with the keyboard, restart it — Expected: `labels.json` has both, the page opens at product 3; the name is not in the page until `n`.
- [ ] **Step 5: Commit** — `feat(b6): the labelling page`

**Stop here.** The owner labels the 200 products. Tasks 6 and 7 run after that.

### Task 6: The measurement run

**Files:**
- Create: `scripts/catalogue/style/images.ts`, `scripts/catalogue/style/measure.ts`
- Modify: `package.json` (`catalogue:style-measure`)

**Interfaces:**
- Consumes: Tasks 1-5.
- Produces: `fetchImages(urls: string[]): Promise<{ paths: Map<string, string>; failed: string[] }>`; `data/b6/results.json`: per variant and product, the raw 8 cosines, the photo type, and the quiz-photo similarity per style; timings per variant.

- [ ] **Step 1: Implement** `fetchImages` to the Global Constraints, and `measure.ts`: for each variant, embed the prompts (averaged per style and kind), the pictures of both samples, and the quiz photos (`public/quiz/*-640.webp`, grouped by their style in `QUIZ_PHOTOS`); raw cosine per style; the quiz experiment's score per style is the mean of the 3 highest cosines with that style's quiz photos.
- [ ] **Step 2: Run** `pnpm catalogue:style-measure` — Expected: `results.json` with 4 variants × (200 + 2000) products minus the failed pictures, counted.
- [ ] **Step 3: Commit** `results.json` — `feat(b6): the measurement run`

### Task 7: The report

**Files:**
- Create: `scripts/catalogue/style/report.ts`, `docs/reviews/2026-11-28-b6-style-measurement.md` (written by it)
- Modify: `package.json` (`catalogue:style-report`), `CLAUDE.md` (the commands), `docs/plans/2026-11-24-phase-3b-roadmap.md` (B6 status)

- [ ] **Step 1: Implement** the report from `results.json`, `labels.json` and the samples. Per variant, with both normalisations (statistics over the whole stats sample; per kind group): the hit rate and its Wilson lower bound, overall, per photo type, per kind group; the tier it gives; the label threshold fitted on all labels, its **cross-validated** precision and lower bound (the figure the decision uses), and how many products of the stats sample it would label. Every rate states its number of answers. Also: the word baseline's hit rate and how many products it labels at all; the quiz-photo experiment's hit rate; palette rule accuracy (`paletteOf` against the owner's palette, products the owner gave one); materials coverage of the sample; "cannot tell" count; failed pictures; time per picture per variant. Ends with the variant that has the highest lower bound and its tier, as a recommendation for the owner.
- [ ] **Step 2: Run** `pnpm catalogue:style-report` — Expected: the report file, every number filled, no NaN.
- [ ] **Step 3: Run** `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test` — Expected: pass.
- [ ] **Step 4: Commit** — `docs(b6): the style measurement report`
