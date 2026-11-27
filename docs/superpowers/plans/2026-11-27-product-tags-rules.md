# Product tags by rules (B6, step 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every catalogue product gets a palette and materials from its feed's colour and material words, and the search sorts by them at once, with no "untagged last" rule.

**Architecture:** Pure word rules in `src/server/catalogue/productTags.ts`, run by the nightly import for every product and written with the other data columns. `tasteMatch` and the search SQL change together: the style part is the neutral 0.5 with weight 0 until the measurement (step 2 of the spec); a missing palette or material gives the mean of the profile's numbers; the score is never null for a profile.

**Tech Stack:** TypeScript, Drizzle on Postgres (PGlite in tests), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-27-product-style-tags-design.md` (sections "Decided by the owner", "Design" 1 and 3, "Order of work" 1).

## Global Constraints

- Tag ids only from `src/domain/taste/styles.ts` (`PALETTE_IDS`, `MATERIAL_IDS`).
- Until the measurement: `TASTE_WEIGHTS = { style: 0, palette: 0.5, materials: 0.5 }`; the style part is exactly `0.5`.
- A missing palette gives the mean of the profile's 5 palette numbers; missing or unknown materials give the mean of the profile's material numbers (0 when the profile has none). Never 0 for a gap in a feed.
- The SQL score must equal `tasteMatch` to 6 decimals (existing test).
- No migration: `palette`, `tag_materials`, `tag_source` exist in `catalogue_products`. `style` and `second_style` are not written by this work.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Branch `feat/product-tags-rules` from `dev`; merge to `dev`, then `dev` to `main`.

## Review Focus

1. Words as the feeds really write them: capitalised (Kondela "Látka", "Hnedá") and Slovak ("biela", "ekokoža", "masívne drevo") map like the Czech ones (test in Task 1).
2. Legs are not the product of soft furniture ("kovové nožky" on a sofa), but a metal base of a table or chair is its material (test in Task 1).
3. Chipboard, MDF, laminate count as wood only when the colour names a wood ("dub sonoma"); white laminate is no wood (test in Task 1).
4. A profile with no material numbers (every material shown once) gives a materials part of 0 for everyone, in TS and SQL alike, never NaN or null (tests in Task 3).
5. A product with tags the profile does not know ("brick" when the profile has no brick) is neutral, not 0 (test in Task 3).

---

### Task 1: Word rules for palette and materials

**Files:**
- Create: `src/server/catalogue/productTags.ts`
- Test: `src/server/catalogue/productTags.test.ts`

**Interfaces:**
- Produces: `paletteOf(colour: string | null): PaletteId | null`, `materialsOf(materials: readonly string[], colour: string | null, kind: string): MaterialId[]` (unique, in `MATERIAL_IDS` order). Both import the id types from `#/domain`. `SOFT_KINDS` (exported): `sofa`, `sofa_bed`, `sofa_corner`, `sofa_small`, `sofa_u`, `armchair`, `bed`, `bed_single`, `pouf`.

- [ ] **Step 1: Write the failing tests**

```ts
describe('paletteOf', () => {
  it.each([
    ['béžová', 'neutral'], ['šedá', 'neutral'], ['sivá', 'neutral'],
    ['bílá', 'light'], ['biela', 'light'], ['světlá/šedá', 'light'],
    ['tmavá/šedá', 'dark'], ['modrá/tmavá', 'dark'], ['tmavě modrá', 'dark'], ['dub tmavý', 'dark'], ['černá', 'dark'], ['čierna', 'dark'],
    ['přírodní', 'warm'], ['Hnedá', 'warm'], ['dub sonoma', 'warm'],
    ['zelená', 'colourful'], ['barevná', 'colourful'], ['farebná', 'colourful'], ['vzor', 'colourful'],
    ['hnědá/oranžová/červená', 'colourful'],
    ['béžová/bílá', 'neutral'],
  ])('%s is %s', (colour, palette) => expect(paletteOf(colour)).toBe(palette))
  it('nothing to read gives null', () => {
    expect(paletteOf(null)).toBeNull()
    expect(paletteOf('  ')).toBeNull()
    expect(paletteOf('majestic')).toBeNull()
  })
})

describe('materialsOf', () => {
  it('wood takes its shade from the colour', () => {
    expect(materialsOf(['dřevo masiv'], 'přírodní', 'table')).toEqual(['light-wood'])
    expect(materialsOf(['masívne drevo'], 'tmavá/hnedá', 'table')).toEqual(['dark-wood'])
    expect(materialsOf(['drevo'], null, 'table')).toEqual(['wood'])
    // A dark word wins over an oak or "natural".
    expect(materialsOf(['dřevo'], 'dub tmavý', 'table')).toEqual(['dark-wood'])
    expect(materialsOf(['dřevo'], 'přírodní/tmavá', 'table')).toEqual(['dark-wood'])
    expect(materialsOf(['lamino'], 'dub wotan', 'dresser')).toEqual(['dark-wood'])
    expect(materialsOf(['dřevo'], 'jasan', 'table')).toEqual(['light-wood'])
  })
  it('fabric, leather, metal, rattan, stone in Czech and Slovak, any case', () => {
    expect(materialsOf(['Látka'], null, 'sofa')).toEqual(['fabric'])
    expect(materialsOf(['kombinace látky a ekokůže'], null, 'sofa')).toEqual(['fabric', 'leather'])
    expect(materialsOf(['ekokoža'], null, 'armchair')).toEqual(['leather'])
    expect(materialsOf(['kov+mdf'], null, 'bookshelf')).toEqual(['metal'])
    expect(materialsOf(['ratan'], null, 'chair')).toEqual(['rattan'])
    expect(materialsOf(['mramor'], 'bílá', 'coffee_table')).toEqual(['stone'])
  })
  it('legs are not the product of soft furniture, but are of a table or a chair', () => {
    expect(materialsOf(['látka', 'kovové nožky', 'dřevěné nožky'], 'šedá', 'sofa')).toEqual(['fabric'])
    expect(materialsOf(['MDF', 'kovová podnož'], 'dub sonoma', 'table')).toEqual(['light-wood', 'metal'])
    expect(materialsOf(['látka', 'kovové nožky'], null, 'chair')).toEqual(['fabric', 'metal'])
  })
  it('boards are wood only in a wood colour', () => {
    expect(materialsOf(['lamino'], 'bílá', 'wardrobe')).toEqual([])
    expect(materialsOf(['Dřevotříska'], 'dub sonoma', 'wardrobe')).toEqual(['light-wood'])
  })
  it('plastics, glass and unknown words give nothing', () => {
    expect(materialsOf(['polypropylén', 'sklo', 'kamenina'], null, 'chair')).toEqual([])
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm vitest run src/server/catalogue/productTags.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement both functions**

Words are lower-cased; a colour is split on `/ , ; + &` and on the words " a " / " i ". Word lists are data (`as const` tables). Patterns match at the **start of a word** (`(?<!\p{L})…`, flag `u`).

`paletteOf`, in this order:
1. Any word starting with `barevn`, `farebn`, `vícebarevn`, `viacfarebn`, `vzor`, `pestr` → `colourful`.
2. Three or more words that name a colour (any table below) → `colourful`.
3. A dark modifier anywhere (`tmav`) → `dark`.
4. The **first** word that names a colour decides: white (`bíl`, `biel`, `krémov`, `smetanov`, `průhledn`, `priehľadn`) → `light`; neutral (`šed`, `siv`, `béžov`, `stříbrn`, `striebor`, `antracit`) → `neutral`; warm (`hněd`, `hned`, `přírodn`, `prírodn`, `oranžov`, `zlat`, `měděn`, `medén`, `terakot`, and wood names `dub`, `buk`, `ořech`, `orech`, `borovic`, `sonoma`, `wenge`, `jasan`, `třešeň`, `čerešň`, `artisan`) → `warm`; dark (`čern`, `čiern`) → `dark`; chromatic (`zelen`, `modr`, `červen`, `žlut`, `žlt`, `růžov`, `ružov`, `fialov`, `tyrkysov`, `vínov`, `bordó`, `petrolej`, `mentolov`) → `colourful`.
5. A light modifier anywhere (`světl`, `svetl`) turns `neutral` or `warm` into `light`.
6. No colour word → `null`.

`materialsOf`: for a kind in `SOFT_KINDS` only, skip a material string that contains a word starting with `nožk`, `noh`, `podnož` (on a sofa the legs are not the product; on a table or chair the base is, owner 2026-11-27). For each other string collect every family whose pattern matches:
- wood: `dřev`, `drev`, `masiv`, `masív`, `dub`, `buk`, `borovic`, `bambus`, `překližk`, `preglejk`, `dýh`, `eukalypt`, `jasan`, `ořech`, `orech`, `teak`, `akáci`, `mango`, `ohýban`, `bříz`, `brez`;
- board (wood only if the colour has a wood name from the warm list or `přírodn`/`prírodn`): `lamino`, `mdf`, `dřevotřísk`, `drevotriesk`, `dtd`, `ltd`, `hdf`, `voštinov`;
- fabric: `látk`, `polyester`, `vln`, `čalou`, `čalún`, `polstrov`, `samet`, `zamat`, `žinylk`, `ženilk`, `bavln`, `textil`, `manšestr`, `menčester`, `buklé`, `bouclé`, `viskóz`, `mikrovlák`, `vlák`, `nylon`, `len` (whole word), `ľan`, `jut`, `polyamid`, `lyocell`, `plyš`;
- leather: `kůž`, `kož`, `ekokůž`, `ekokož`, `imitac`, `imitác`;
- metal: `kov`, `celokov`, `chrom`, `chróm`, `ocel`, `oceľ`, `želez`, `hliník`, `mosaz`, `mosadz`, `nerez`;
- rattan: `ratan`, `proutí`, `prútie`, `výplet`, `mořsk`, `morsk`, `rákos`;
- stone: `mramor`, `kámen`, `kameň`, `beton`, `betón`, `cement`, `břidlic`, `bridlic`, `terrazz`, `travertin`, `žul`;
- plaster: `sádr`, `omítk`, `omietk`; brick: `cihl`, `tehl`.
Wood (and a board in a wood colour) becomes `light-wood` when the colour has a light wood word (`přírodn`, `prírodn`, `světl`, `svetl`, `bíl`, `biel`, `béžov`, `dub`, `buk`, `borovic`, `jasan`, `bříz`, `brez`), `dark-wood` when it has a dark one (`tmav`, `hněd`, `hned`, `ořech`, `orech`, `wenge`, `wotan`, `lefkas`, `čern`, `čiern`, `třešeň`, `čerešň`), `wood` when neither. A dark word wins: with `tmav` (or another dark word) the wood is `dark-wood` whatever else the colour says (owner 2026-11-27). Dark words also include `wotan`, `lefkas`.

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm vitest run src/server/catalogue/productTags.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit** — `feat(catalogue): palette and materials from the feed's words`

### Task 2: The import writes the tags

**Files:**
- Modify: `src/server/catalogue/store.ts` (`CatalogueRow`, `DATA_COLUMNS`)
- Modify: `src/server/catalogue/importShop.ts`
- Modify: test helpers that build `CatalogueRow` (`src/server/catalogue/search.test.ts` `product()`, `store.test.ts`, any other `CatalogueRow` literal found by `pnpm typecheck`)
- Test: `src/server/catalogue/importShop.test.ts`

**Interfaces:**
- Consumes: `paletteOf`, `materialsOf` (Task 1).
- Produces: `CatalogueRow` now carries `palette: string | null`, `tagMaterials: string[]`, `tagSource: 'rules' | null` (removed from its `Omit` list); `DATA_COLUMNS` gains `palette`, `tag_materials`, `tag_source`, so an upsert rewrites them and a change of tags counts as "changed".

- [ ] **Step 1: Write the failing test** in the first import test (`imports a fixture feed…`), extend the `toMatchObject` of `bonami-cz:1910276` (colour "hnědá/světlá", material "žinylka") with:

```ts
palette: 'light',
tagMaterials: ['fabric'],
tagSource: 'rules',
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm vitest run src/server/catalogue/importShop.test.ts`
Expected: FAIL (palette null).

- [ ] **Step 3: Implement.** In `flush`, each row gets `palette: paletteOf(product.colour)`, `tagMaterials: materialsOf(product.materials, product.colour, kind)`, `tagSource` `'rules'` when either is non-empty, else `null`. Update the `CatalogueRow` type and `DATA_COLUMNS`; give the test helpers `palette: null, tagMaterials: [], tagSource: null`.

- [ ] **Step 4: Run** `pnpm vitest run src/server/catalogue` — Expected: PASS (all catalogue tests).

- [ ] **Step 5: Commit** — `feat(catalogue): the import writes palette and materials tags`

### Task 3: The match without the null rule

**Files:**
- Modify: `src/domain/taste/match.ts`
- Modify: `src/server/catalogue/search.ts` (`caseOf`, `scoreOf`, the file comment)
- Test: `src/domain/taste/match.test.ts`, `src/server/catalogue/search.test.ts`

**Interfaces:**
- Produces: `tasteMatch(profile: TasteProfile, tags: ProductTags): number` (no longer `number | null`); `TASTE_WEIGHTS = { style: 0, palette: 0.5, materials: 0.5 }`; `NEUTRAL_STYLE = 0.5` (exported from `match.ts` and `#/domain`). `ProductTags` keeps its shape; `style` and `secondStyle` are the shown label and do not enter the score.
- `caseOf(column, ids, value, otherwise: SQL)`: the `else` value is now a parameter.

- [ ] **Step 1: Rewrite `match.test.ts`** with the profile already in it (palettes mean `0.3`, materials mean `(0.9+0.6+0.1)/3`):

```ts
const PALETTE_MEAN = 0.3
const MATERIALS_MEAN = (0.9 + 0.6 + 0.1) / 3
const tags = (palette: PaletteId | null, materials: MaterialId[]): ProductTags =>
  ({ style: null, secondStyle: null, palette, materials })

it('palette and materials, half each; the style part is neutral with weight 0', () => {
  expect(tasteMatch(profile, tags('light', ['light-wood', 'fabric']))).toBeCloseTo(0.5 * 0.8 + 0.5 * 0.9)
  expect(tasteMatch(profile, tags('dark', ['metal']))).toBeCloseTo(0.5 * 0 + 0.5 * 0.1)
})
it('a style label does not change the score', () => {
  expect(tasteMatch(profile, { ...tags('light', []), style: 'japandi' })).toBe(tasteMatch(profile, tags('light', [])))
})
it('no palette gives the mean of the profile's palettes', () => {
  expect(tasteMatch(profile, tags(null, ['fabric']))).toBeCloseTo(0.5 * PALETTE_MEAN + 0.5 * 0.6)
})
it('no materials, or only ones the profile never saw, give the mean of its materials', () => {
  expect(tasteMatch(profile, tags('neutral', []))).toBeCloseTo(0.5 * 0.5 + 0.5 * MATERIALS_MEAN)
  expect(tasteMatch(profile, tags('neutral', ['rattan']))).toBeCloseTo(0.5 * 0.5 + 0.5 * MATERIALS_MEAN)
})
it('a profile without material numbers gives 0 for that part', () => {
  expect(tasteMatch({ ...profile, materials: {} }, tags('light', ['fabric']))).toBeCloseTo(0.5 * 0.8)
})
it('an untagged product has a score', () => {
  expect(tasteMatch(profile, tags(null, []))).toBeCloseTo(0.5 * PALETTE_MEAN + 0.5 * MATERIALS_MEAN)
})
```

- [ ] **Step 2: Change the search tests.** Replace `taste order, untagged last, then price` with `taste order by palette and materials; an untagged product sits by the profile's means; ties by price`: same four products and tags; expect `['japandi', 'cheap', 'dear', 'industrial']` and `results[1].score` close to `0.5 * 0.3 + 0.5 * ((0.9 + 0.6 + 0.1) / 3)`. In `the SQL score equals tasteMatch on every row` drop `?? NaN`, and run the same comparison a second time with `{ ...profile, materials: {} }`.

- [ ] **Step 3: Run to verify they fail**

Run: `pnpm vitest run src/domain/taste/match.test.ts src/server/catalogue/search.test.ts`
Expected: FAIL (null scores, old weights).

- [ ] **Step 4: Implement.** `tasteMatch`: `style·NEUTRAL_STYLE + palette·(profile.palettes[p] ?? mean) + materials·(max over the product's materials the profile has, else the mean of the profile's material numbers, 0 if it has none)`. `scoreOf` in SQL: the same; palette `case … else <mean>`; materials `coalesce((select max(case m … else null end) from unnest(tag_materials) as m), <mean>)`; no `case when style is null`; still `round(…::numeric, 6)::float8`. Update the comments in both files (no "untagged last").

- [ ] **Step 5: Run** `pnpm vitest run src/domain/taste src/server/catalogue` — Expected: PASS.

- [ ] **Step 6: Commit** — `feat(taste): the match uses palette and materials now; no product sorts last for lack of a style`

### Task 4: Docs and the whole check

**Files:**
- Modify: `CLAUDE.md` (catalogue bullet: palette and materials by rules in `productTags.ts`; "sorted by `tasteMatch` … untagged last" becomes "sorted by `tasteMatch` (palette and materials now; style after the B6 measurement), then price"; "Style tags are empty until B6" becomes "Style scores come with B6 step 3")
- Modify: `docs/plans/2026-11-24-phase-3b-roadmap.md` (B6 status: step 1 built)

- [ ] **Step 1: Edit the docs as listed.**
- [ ] **Step 2: Run** `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test` — Expected: all pass.
- [ ] **Step 3: Commit** — `docs: B6 step 1 (palette and materials by rules)`
