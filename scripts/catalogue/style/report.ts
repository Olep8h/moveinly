// The style measurement report (B6, step 2): from the run (data/b6/results.json), the samples and
// the owner's labels, how often each model variant puts the owner's style among its two best,
// with the Wilson lower bound (80 %), per photo type and kind group, under both normalisations;
// the weight tier it gives; the label threshold checked by cross-validation; the word baseline;
// the quiz-photo experiment; the palette rules. Every rate says how many answers it rests on.
// Run: pnpm catalogue:style-report
import { readFile, writeFile } from 'node:fs/promises'
import { STYLE_IDS } from '#/domain'
import { materialsOf, paletteOf } from '#/server/catalogue/productTags'
import { KIND_GROUP } from '#/server/catalogue/style/sample'
import {
  centre,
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
const answered = labels.filter((label) => !label.cannotTell)
const cannotTell = labels.length - answered.length

const pct = (value: number) => `${Math.round(value * 1000) / 10} %`
function rate(hits: number, n: number): string {
  if (n === 0) return '— (0)'
  return `${pct(hits / n)} (lower ${pct(wilsonLower(hits, n))}; ${hits}/${n})`
}

type Mode = 'catalogue' | 'kind'
/** Per-style statistics: over the whole statistics sample, or per kind group (a group under 30 uses the whole). */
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
  for (const label of answered) {
    const item = byId.get(label.id)
    const found = products[label.id] as
      { raw: number[]; quiz: number[] } | undefined
    if (!item || !found) continue
    const vector = productVector(found[field], stats(item))
    const hit = isHit(label.styles, topTwo(vector))
    add(overall, 'all', hit)
    add(byPhoto, results.photoKind[label.id] ?? 'unknown', hit)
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
  return {
    overall: overall.all ?? [0, 0],
    byPhoto,
    byGroup,
    scored,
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
say()

const best: Array<{ name: string; lower: number }> = []
for (const [id, variant] of Object.entries(results.variants))
  for (const mode of ['catalogue', 'kind'] as const) {
    const result = evaluate(variant.products, 'raw', mode)
    const [hits, n] = result.overall
    const lower = wilsonLower(hits, n)
    const tier = tierOf(lower)
    best.push({ name: `${id}, statistics per ${mode}`, lower })
    say(`## ${id}, statistics per ${mode}`)
    say()
    say(
      `- Model: ${variant.model} @ ${variant.revision.slice(0, 7)}, ${variant.dtype}; ${variant.msPerPicture} ms per picture.`,
    )
    say(
      `- **Owner's style among the two best: ${rate(hits, n)}** → tier: style ${tier.style.toFixed(2)}, palette ${tier.palette.toFixed(3)}, materials ${tier.materials.toFixed(3)}.`,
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
  let n = 0
  let right = 0
  for (const label of labels) {
    const item = byId.get(label.id)
    if (!item || label.palette === null) continue
    n++
    if (paletteOf(item.colour) === label.palette) right++
  }
  const withMaterials = sample.filter(
    (item) => materialsOf(item.materials, item.colour, item.kind).length > 0,
  ).length
  say(`- Palette rule agrees with the owner: ${rate(right, n)}.`)
  say(
    `- Materials found for ${withMaterials} of ${sample.length} sampled products.`,
  )
}
say()

best.sort((a, b) => b.lower - a.lower)
const top = best.at(0)
say('## Recommendation')
say()
say(
  top
    ? `The highest lower bound: **${top.name}**, ${pct(top.lower)} → style weight ${tierOf(top.lower).style.toFixed(2)}. The owner decides the model and the tier.`
    : 'No labels yet.',
)

await writeFile(OUT, `${lines.join('\n')}\n`)
console.log(`written ${OUT}`)
