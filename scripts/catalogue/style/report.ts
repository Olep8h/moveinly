// The style measurement report (B6, step 2): from the run (data/b6/results.json), the samples and
// the owner's labels, how often each model variant puts the owner's style among its two best,
// with the Wilson lower bound (80 %), per photo type and kind group, under both normalisations;
// the weight tier it gives; the label threshold checked by cross-validation; the word baseline;
// the quiz-photo experiment; the palette rules. Every rate says how many answers it rests on.
// Run: pnpm catalogue:style-report
import { readFile, writeFile } from 'node:fs/promises'
import { PALETTE_IDS, STYLE_IDS } from '#/domain'
import { seededRandom, shuffled } from '#/server/catalogue/style/random'
import { materialsOf, paletteOf } from '#/server/catalogue/productTags'
import { KIND_GROUP } from '#/server/catalogue/style/sample'
import {
  auc,
  bestPair,
  centre,
  chanceOfHit,
  crossValidated,
  isHit,
  labelThreshold,
  productVector,
  styleStats,
  tierOf,
  topTwo,
  wilsonLower,
} from '#/server/catalogue/style/styleMath'
import { styleFromWords } from '#/server/catalogue/style/styleWords'
import type { StyleId } from '#/domain'
import type { Label } from '#/server/catalogue/style/labels'
import type { Candidate, KindGroup } from '#/server/catalogue/style/sample'
import type { StyleStats } from '#/server/catalogue/style/styleMath'

const SEED = 20261127
const OUT = 'docs/reviews/2026-11-28-b6-style-measurement.md'

interface Results {
  photoKind: Record<string, 'packshot' | 'interior'>
  failed: string[]
  undecodable: string[]
  variants: Record<
    string,
    {
      model: string
      revision: string
      dtype: string
      msPerPicture: number
      products: Record<string, { raw: number[]; quiz: number[] }>
    }
  >
}

const json = async <T>(path: string) =>
  JSON.parse(await readFile(path, 'utf8')) as T
const sample = await json<Candidate[]>('data/b6/sample.json')
const statsSample = await json<Candidate[]>('data/b6/stats-sample.json')
const labels = await json<Label[]>('data/b6/labels.json').catch(
  () => [] as Label[],
)
const results = await json<Results>('data/b6/results.json')

const byId = new Map(sample.map((item) => [item.id, item]))
const groupOf = (item: Candidate): KindGroup => KIND_GROUP[item.kind] ?? 'other'
/** The photo type, with Nejlevnějšínábytek's stain swatches ("moření": a square of wood texture) apart from rooms. */
const photoTypeOf = (item: Candidate) => {
  const kind = results.photoKind[item.id] as string | undefined
  if (kind === 'interior' && /mořen|moren/i.test(item.name))
    return 'stain swatch'
  return kind ?? 'unknown'
}
const answered = labels.filter((label) => !label.cannotTell)
const cannotTell = labels.length - answered.length

const pct = (value: number) => `${Math.round(value * 1000) / 10} %`
function rate(hits: number, n: number): string {
  if (n === 0) return '— (0)'
  return `${pct(hits / n)} (lower ${pct(wilsonLower(hits, n))}; ${hits}/${n})`
}

type Mode = 'none' | 'catalogue' | 'kind group'
const MODE_NAME: Record<Mode, string> = {
  none: 'no per-style normalisation (each product centred only)',
  catalogue: 'statistics per catalogue',
  'kind group': 'statistics per kind group',
}
/** Per-style statistics: none (mean 0, sd 1), over the whole statistics sample, or per kind group (a group under 30 uses the whole). */
function statsFor(
  vectors: Partial<Record<string, { raw: number[]; quiz: number[] }>>,
  field: 'raw' | 'quiz',
  mode: Mode,
): (item: Candidate) => StyleStats {
  const rows = (items: Candidate[]) =>
    items.flatMap((item) => {
      const found = vectors[item.id]
      return found ? [centre(found[field])] : []
    })
  if (mode === 'none') {
    const neutral = {
      mean: STYLE_IDS.map(() => 0),
      sd: STYLE_IDS.map(() => 1),
    }
    return () => neutral
  }
  const whole = styleStats(rows(statsSample))
  if (mode === 'catalogue') return () => whole
  const perGroup = new Map<KindGroup, StyleStats>()
  for (const group of new Set(statsSample.map(groupOf))) {
    const groupRows = rows(
      statsSample.filter((item) => groupOf(item) === group),
    )
    perGroup.set(group, groupRows.length >= 30 ? styleStats(groupRows) : whole)
  }
  return (item) => perGroup.get(groupOf(item)) ?? whole
}

interface Evaluation {
  overall: [number, number]
  byPhoto: Partial<Record<string, [number, number]>>
  byGroup: Partial<Record<string, [number, number]>>
  scored: Array<{ score: number; right: boolean }>
  /** Per style with at least 10 owner answers: how well its score tells them from the rest. */
  aucs: Array<{ style: StyleId; value: number; positives: number }>
  wouldLabel: number | null
  threshold: ReturnType<typeof labelThreshold>
  checked: ReturnType<typeof crossValidated>
}

function evaluate(
  products: Record<string, { raw: number[]; quiz: number[] }>,
  field: 'raw' | 'quiz',
  mode: Mode,
): Evaluation {
  const stats = statsFor(products, field, mode)
  const add = (
    table: Partial<Record<string, [number, number]>>,
    key: string,
    hit: boolean,
  ) => {
    const [hits, n] = table[key] ?? [0, 0]
    table[key] = [hits + (hit ? 1 : 0), n + 1]
  }
  const overall: Partial<Record<string, [number, number]>> = {}
  const byPhoto: Partial<Record<string, [number, number]>> = {}
  const byGroup: Partial<Record<string, [number, number]>> = {}
  const scored: Array<{ score: number; right: boolean }> = []
  const vectors: Array<{ vector: number[]; styles: StyleId[] }> = []
  for (const label of answered) {
    const item = byId.get(label.id)
    const found = products[label.id] as
      { raw: number[]; quiz: number[] } | undefined
    if (!item || !found) continue
    const vector = productVector(found[field], stats(item))
    vectors.push({ vector, styles: label.styles })
    const hit = isHit(label.styles, topTwo(vector))
    add(overall, 'all', hit)
    add(byPhoto, photoTypeOf(item), hit)
    add(byGroup, groupOf(item), hit)
    const best = Math.max(...vector)
    const top = STYLE_IDS[vector.indexOf(best)]
    scored.push({ score: best, right: label.styles.includes(top) })
  }
  const threshold = labelThreshold(scored)
  const wouldLabel =
    threshold === null
      ? null
      : statsSample.filter((item) => {
          const found = products[item.id] as
            { raw: number[]; quiz: number[] } | undefined
          return (
            found !== undefined &&
            Math.max(...productVector(found[field], stats(item))) >=
              threshold.threshold
          )
        }).length
  const aucs = STYLE_IDS.flatMap((style, column) => {
    const positives = vectors.filter((row) => row.styles.includes(style))
    if (positives.length < 10) return []
    const value = auc(
      vectors.map((row) => row.vector[column]),
      vectors.map((row) => row.styles.includes(style)),
    )
    return value === null ? [] : [{ style, value, positives: positives.length }]
  })
  return {
    overall: overall.all ?? [0, 0],
    byPhoto,
    byGroup,
    scored,
    aucs,
    wouldLabel,
    threshold,
    checked: crossValidated(scored, SEED),
  }
}

const lines: string[] = []
const say = (line = '') => lines.push(line)
say('# B6 style measurement')
say()
say(
  `Labelled: ${labels.length} of ${sample.length}; "cannot tell" ${cannotTell}; counted ${answered.length}. Pictures failed: ${results.failed.length}, not decoded: ${results.undecodable.length}.`,
)
say(
  'A hit: the model\'s two best styles contain one of the owner\'s styles. "lower" is the Wilson lower bound at 80 %; the tier follows it (≥ 75 % style ⅓; 50-75 % style 0.15; < 50 % style 0). The label threshold is checked by two-fold cross-validation.',
)
say(
  "The hit rate also rewards matching the owner's own leaning (minimal and Scandinavian lead the labels), so it is read against the baselines below. AUC says how well a style's score tells the products of that style from the rest (0.5: no signal; 1: perfect); it is what a sort by taste needs, whatever the leaning.",
)
say()

say('## Baselines')
say()
{
  const owned = answered.map((label) => label.styles)
  const chance =
    owned.reduce((sum, styles) => sum + chanceOfHit(styles.length), 0) /
    (owned.length || 1)
  say(`- Two styles at random: ${pct(chance)} expected.`)
  const all = bestPair(owned)
  say(
    `- The same two styles for every product (${all.pair.join(' + ')}, the labels' own leaning): ${rate(all.hits, owned.length)}.`,
  )
  const order = shuffled(owned, seededRandom(SEED))
  const half = Math.ceil(order.length / 2)
  const halves = [order.slice(0, half), order.slice(half)]
  let checkedHits = 0
  halves.forEach((fit, index) => {
    const { pair } = bestPair(fit)
    checkedHits += halves[1 - index].filter((styles) =>
      isHit(styles, pair),
    ).length
  })
  say(
    `- The same, the pair chosen on one half and checked on the other: ${rate(checkedHits, owned.length)}.`,
  )
}
say()

const best: Array<{ name: string; lower: number; meanAuc: number }> = []
for (const [id, variant] of Object.entries(results.variants))
  for (const mode of ['none', 'catalogue', 'kind group'] as const) {
    const result = evaluate(variant.products, 'raw', mode)
    const [hits, n] = result.overall
    const lower = wilsonLower(hits, n)
    const tier = tierOf(lower)
    const meanAuc =
      result.aucs.reduce((sum, entry) => sum + entry.value, 0) /
      (result.aucs.length || 1)
    best.push({ name: `${id}, ${MODE_NAME[mode]}`, lower, meanAuc })
    say(`## ${id}, ${MODE_NAME[mode]}`)
    say()
    say(
      `- Model: ${variant.model} @ ${variant.revision.slice(0, 7)}, ${variant.dtype}; ${variant.msPerPicture} ms per picture.`,
    )
    say(
      `- **Owner's style among the two best: ${rate(hits, n)}** → tier: style ${tier.style.toFixed(2)}, palette ${tier.palette.toFixed(3)}, materials ${tier.materials.toFixed(3)}.`,
    )
    say(
      `- **Mean AUC ${meanAuc.toFixed(3)}** over the styles with 10 or more answers: ${result.aucs
        .map(
          (entry) =>
            `${entry.style} ${entry.value.toFixed(2)} (${entry.positives})`,
        )
        .join('; ')}.`,
    )
    say(
      `- By photo type: ${Object.entries(result.byPhoto)
        .map(([kind, count]) => `${kind} ${rate(...(count ?? [0, 0]))}`)
        .join('; ')}.`,
    )
    say(
      `- By kind group: ${Object.entries(result.byGroup)
        .map(([group, count]) => `${group} ${rate(...(count ?? [0, 0]))}`)
        .join('; ')}.`,
    )
    const threshold = result.threshold
    say(
      threshold === null
        ? '- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.'
        : `- Label threshold ${threshold.threshold.toFixed(3)}: on all labels ${threshold.shown} shown, lower ${pct(threshold.lower)}; would label ${result.wouldLabel ?? 0} of ${statsSample.length} catalogue products.`,
    )
    say(
      `- Label threshold, cross-validated: ${result.checked.shown} shown on the other half, ${result.checked.right} right, lower ${pct(result.checked.lower)} (folds: ${result.checked.folds
        .map((fold) =>
          fold.threshold === null
            ? 'no threshold'
            : `${fold.threshold.toFixed(3)} → ${fold.right}/${fold.shown}`,
        )
        .join(', ')}).`,
    )
    say()
  }

say(
  '## The quiz-photo experiment (product picture against the quiz photos of each style)',
)
say()
for (const [id, variant] of Object.entries(results.variants)) {
  const [hits, n] = evaluate(variant.products, 'quiz', 'catalogue').overall
  say(`- ${id}: ${rate(hits, n)}`)
}
say()

say('## The word baseline (style from words in the name and materials)')
say()
{
  let covered = 0
  let hits = 0
  for (const label of answered) {
    const item = byId.get(label.id)
    if (!item) continue
    const words: StyleId[] = styleFromWords(item.name, item.materials)
    if (words.length === 0) continue
    covered++
    if (isHit(label.styles, words)) hits++
  }
  say(
    `- Gives a style to ${covered} of ${answered.length} labelled products; among them ${rate(hits, covered)}.`,
  )
}
say()

say('## Palette and materials rules')
say()
{
  let given = 0
  let covered = 0
  let right = 0
  const confusion = new Map<string, number>()
  for (const label of labels) {
    const item = byId.get(label.id)
    if (!item || label.palette === null) continue
    given++
    const rule = paletteOf(item.colour)
    if (rule === null) continue
    covered++
    if (rule === label.palette) right++
    const key = `${label.palette}|${rule}`
    confusion.set(key, (confusion.get(key) ?? 0) + 1)
  }
  say(
    `- The rule gives a palette for ${covered} of ${given} products the owner gave one (no colour in the feed: a neutral part, not an error).`,
  )
  say(
    `- Where it gives one, it agrees with the owner: ${rate(right, covered)}.`,
  )
  say()
  say(`| owner \\ rule | ${PALETTE_IDS.join(' | ')} |`)
  say(`|---|${PALETTE_IDS.map(() => '---').join('|')}|`)
  for (const owner of PALETTE_IDS)
    say(
      `| ${owner} | ${PALETTE_IDS.map((rule) => confusion.get(`${owner}|${rule}`) ?? 0).join(' | ')} |`,
    )
  say()
  const withMaterials = sample.filter(
    (item) => materialsOf(item.materials, item.colour, item.kind).length > 0,
  ).length
  say(
    `- Materials found for ${withMaterials} of ${sample.length} sampled products.`,
  )
}
say()

const byLower = [...best].sort((a, b) => b.lower - a.lower).at(0)
const byAuc = [...best].sort((a, b) => b.meanAuc - a.meanAuc).at(0)
say('## Recommendation')
say()
if (answered.length === 0) say('No labels yet.')
else if (byLower && byAuc) {
  say(
    `- The highest lower bound: **${byLower.name}**, ${pct(byLower.lower)} → style weight ${tierOf(byLower.lower).style.toFixed(2)}; read it against the baselines above.`,
  )
  say(
    `- The highest mean AUC (the best taste signal): **${byAuc.name}**, ${byAuc.meanAuc.toFixed(3)}.`,
  )
  say(
    '- Both are the best of 12 configurations measured on the same labels, which flatters the winner a little. The owner decides the model and the tier.',
  )
}

await writeFile(OUT, `${lines.join('\n')}\n`)
console.log(`written ${OUT}`)
