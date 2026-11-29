// The numbers of the style measurement (B6): the Wilson interval, the product vector, the two best
// styles, the weight tiers and the threshold for showing a label, checked by cross-validation.
// See docs/superpowers/specs/2026-11-27-product-style-tags-design.md.
import { STYLE_IDS } from '#/domain'
import { seededRandom, shuffled } from './random'
import type { StyleId } from '#/domain'

/** z for a two-sided 80 % interval. */
const Z80 = 1.2816

/** The lower end of the Wilson interval of `hits` out of `n`; 0 when there is nothing to count. */
export function wilsonLower(hits: number, n: number, z = Z80): number {
  if (n === 0) return 0
  const p = hits / n
  const z2 = z * z
  const middle = p + z2 / (2 * n)
  const spread = z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))
  return (middle - spread) / (1 + z2 / n)
}

const mean = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / (values.length || 1)

export function centre(row: number[]): number[] {
  const average = mean(row)
  return row.map((value) => value - average)
}

export interface StyleStats {
  mean: number[]
  sd: number[]
}

/** Each style's mean and spread over products (rows already centred per product). */
export function styleStats(rows: number[][]): StyleStats {
  const columns = STYLE_IDS.map((_, column) => rows.map((row) => row[column]))
  const means = columns.map(mean)
  const sds = columns.map((values, column) => {
    const sd = Math.sqrt(
      mean(values.map((value) => (value - means[column]) ** 2)),
    )
    return sd === 0 ? 1 : sd
  })
  return { mean: means, sd: sds }
}

/** Raw cosines → minus the product's mean → per style (x − mean) / sd → minus the mean again. */
export function productVector(raw: number[], stats: StyleStats): number[] {
  return centre(
    centre(raw).map(
      (value, column) => (value - stats.mean[column]) / stats.sd[column],
    ),
  )
}

/** The two styles with the highest numbers. */
export function topTwo(row: number[]): StyleId[] {
  return row
    .map((value, index) => ({ value, index }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 2)
    .map(({ index }) => STYLE_IDS[index])
}

export const isHit = (owner: StyleId[], top: StyleId[]) =>
  owner.some((style) => top.includes(style))

export interface Tier {
  style: number
  palette: number
  materials: number
}

/** The weights the owner set for each band of the lower bound (2026-11-27). */
export function tierOf(lower: number): Tier {
  if (lower >= 0.75) return { style: 1 / 3, palette: 1 / 3, materials: 1 / 3 }
  if (lower >= 0.5) return { style: 0.15, palette: 0.425, materials: 0.425 }
  return { style: 0, palette: 0.5, materials: 0.5 }
}

export interface Scored {
  score: number
  right: boolean
}

/**
 * The lowest score at which labels are shown: the largest set of the most confident products,
 * at least `minShown`, whose labels are right with a lower bound of `target`. Null when none.
 */
export function labelThreshold(
  items: Scored[],
  minShown = 30,
  target = 0.9,
): { threshold: number; shown: number; lower: number } | null {
  const sorted = [...items].sort((a, b) => b.score - a.score)
  let found: { threshold: number; shown: number; lower: number } | null = null
  let rightSoFar = 0
  sorted.forEach((item, index) => {
    if (item.right) rightSoFar++
    const shown = index + 1
    if (shown < minShown) return
    const lower = wilsonLower(rightSoFar, shown)
    if (lower >= target) found = { threshold: item.score, shown, lower }
  })
  return found
}

/**
 * The threshold's quality on products it was not fitted on: two halves by the seed, each half's
 * threshold checked on the other. Totals over both checks.
 */
export function crossValidated(
  items: Scored[],
  seed: number,
): {
  folds: Array<{ threshold: number | null; shown: number; right: number }>
  shown: number
  right: number
  lower: number
} {
  const order = shuffled(items, seededRandom(seed))
  const half = Math.ceil(order.length / 2)
  const halves = [order.slice(0, half), order.slice(half)]
  const folds = halves.map((fit, index) => {
    const check = halves[1 - index]
    const threshold = labelThreshold(fit)?.threshold ?? null
    const shownItems =
      threshold === null ? [] : check.filter((item) => item.score >= threshold)
    return {
      threshold,
      shown: shownItems.length,
      right: shownItems.filter((item) => item.right).length,
    }
  })
  const shown = folds[0].shown + folds[1].shown
  const rightCount = folds[0].right + folds[1].right
  return {
    folds,
    shown,
    right: rightCount,
    lower: wilsonLower(rightCount, shown),
  }
}

/** The chance that two styles drawn at random out of eight include one of `owned` styles. */
export function chanceOfHit(owned: number): number {
  const others = STYLE_IDS.length - owned
  const pairs = (count: number) => (count * (count - 1)) / 2
  return 1 - pairs(others) / pairs(STYLE_IDS.length)
}

/** The pair that would hit most often if every product were given it (the labels' own prior). Ties: the first in `STYLE_IDS` order. */
export function bestPair(labels: StyleId[][]): {
  pair: StyleId[]
  hits: number
} {
  let best = { pair: [STYLE_IDS[0], STYLE_IDS[1]] as StyleId[], hits: -1 }
  STYLE_IDS.forEach((first, index) => {
    for (const second of STYLE_IDS.slice(index + 1)) {
      const hits = labels.filter((owned) =>
        isHit(owned, [first, second]),
      ).length
      if (hits > best.hits) best = { pair: [first, second], hits }
    }
  })
  return best
}

/**
 * The area under the ROC curve: the chance that a product of the style scores higher than one
 * not of it (ties count half). 0.5 is no signal. Null when either side is empty.
 */
export function auc(scores: number[], positive: boolean[]): number | null {
  const yes = scores.filter((_, index) => positive[index])
  const no = scores.filter((_, index) => !positive[index])
  if (yes.length === 0 || no.length === 0) return null
  let wins = 0
  for (const a of yes) for (const b of no) wins += a > b ? 1 : a === b ? 0.5 : 0
  return wins / (yes.length * no.length)
}
