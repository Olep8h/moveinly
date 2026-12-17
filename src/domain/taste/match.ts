// How well a product suits a taste profile, from 0 to 1: its palette and materials against the
// profile's (by rules from the shop's words), and a style part from the product picture's style
// scores (CLIP, B6 step 3) against the profile's styles. A gap in a feed (no palette, no material
// the profile knows) gives the profile's mean, not 0, and a product without style scores the
// neutral style part, so no product sorts last for a gap. `style` and `secondStyle` are only the
// label shown to a person (none is shown: owner, 2026-11-29).
// See docs/superpowers/specs/2026-11-27-product-style-tags-design.md and 2026-11-29-style-scores-design.md.
import { STYLE_IDS } from './styles'
import type { MaterialId, PaletteId, StyleId } from './styles'
import type { TasteProfile } from './score'

export interface ProductTags {
  style: StyleId | null
  secondStyle: StyleId | null
  palette: PaletteId | null
  materials: MaterialId[]
  /** The picture's style vector (`productStyleVector`), in `STYLE_IDS` order; null without scores. */
  styleVector: number[] | null
}

/** The weights the B6 measurement chose (owner, 2026-11-29). */
export const TASTE_WEIGHTS = {
  style: 0.15,
  palette: 0.425,
  materials: 0.425,
} as const

/** The style part of a product with no style scores, or a perfectly ambiguous one. */
export const NEUTRAL_STYLE = 0.5

const mean = (values: number[]) =>
  values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length

/** The neutral palette part: the mean of the profile's palettes. */
export const paletteMean = (profile: TasteProfile) =>
  mean(Object.values(profile.palettes))

/** The neutral materials part: the mean of the profile's materials, 0 when it has none. */
export const materialsMean = (profile: TasteProfile) =>
  mean(Object.values(profile.materials))

/** Below this length a profile's styles have no leaning. */
const NO_LEANING = 1e-9

/**
 * The profile's liking of each style a picture is scored for. `modern` has no number of its own in
 * the model: what it is over (or under) the profile's mean goes half to `minimal` and half to
 * `scandinavian`. A profile of the first quiz has no `modern`: it counts as the mean, so nothing
 * moves for such a person.
 */
function modelStyles(profile: TasteProfile): number[] {
  const { modern } = profile.styles
  const values = STYLE_IDS.map((style) => profile.styles[style])
  if (modern === undefined) return values
  const extra = (modern - mean([...values, modern])) / 2
  return STYLE_IDS.map((style, index) =>
    style === 'minimal' || style === 'scandinavian'
      ? values[index] + extra
      : values[index],
  )
}

/**
 * The profile's styles in `STYLE_IDS` order, minus their mean, scaled to length 1; null when
 * they are all equal (no leaning), so such a profile gives the neutral style part.
 */
export function profileStyleUnit(profile: TasteProfile): number[] | null {
  const values = modelStyles(profile)
  const average = mean(values)
  const centred = values.map((value) => value - average)
  const length = Math.hypot(...centred)
  if (!(length > NO_LEANING)) return null
  return centred.map((value) => value / length)
}

/**
 * A picture's style vector from its raw numbers (already minus their mean) and the model's
 * statistics: per style `(x − mean) / sd`, then minus its own mean. Its length is kept: it is
 * how sure the model is.
 */
export function productStyleVector(
  raw: readonly number[],
  stats: { mean: readonly number[]; sd: readonly number[] },
): number[] {
  const normal = raw.map(
    (value, index) => (value - stats.mean[index]) / stats.sd[index],
  )
  const average = mean(normal)
  return normal.map((value) => value - average)
}

/** `0.5 + 0.5 · clamp(k · (unit · vector), −1, 1)`; the neutral 0.5 without either side. */
export function stylePart(
  unit: readonly number[] | null,
  vector: readonly number[] | null,
  k: number,
): number {
  if (unit === null || vector === null) return NEUTRAL_STYLE
  const dot = unit.reduce((sum, value, index) => sum + value * vector[index], 0)
  const scaled = k * dot
  if (!Number.isFinite(scaled)) return NEUTRAL_STYLE
  return NEUTRAL_STYLE + 0.5 * Math.min(1, Math.max(-1, scaled))
}

/**
 * The taste score. `k` is the scale of the style part from the model's statistics; 0 (the
 * default, before the first statistics) leaves the style part neutral.
 */
export function tasteMatch(
  profile: TasteProfile,
  tags: ProductTags,
  k = 0,
): number {
  const palette =
    tags.palette === null
      ? paletteMean(profile)
      : profile.palettes[tags.palette]
  const known = tags.materials.flatMap((material) => {
    const value = profile.materials[material]
    return value === undefined ? [] : [value]
  })
  const materials =
    known.length === 0 ? materialsMean(profile) : Math.max(...known)
  const style = stylePart(profileStyleUnit(profile), tags.styleVector, k)
  return (
    TASTE_WEIGHTS.style * style +
    TASTE_WEIGHTS.palette * palette +
    TASTE_WEIGHTS.materials * materials
  )
}

/**
 * How far over a product with no tags (the profile's means) a score must be for the product to
 * be marked "Matches your style": the mark is for what the profile clearly lifts.
 */
export const MATCH_MARGIN = 0.1

/** True when a product's taste score is clearly over the profile's neutral one; false without a score. */
export function matchesStyle(
  profile: TasteProfile,
  score: number | null,
): boolean {
  if (score === null) return false
  const neutral = tasteMatch(profile, {
    style: null,
    secondStyle: null,
    palette: null,
    materials: [],
    styleVector: null,
  })
  return score >= neutral + MATCH_MARGIN
}

/**
 * What lifted a product's score, for "Matches your style · …": its palette when the profile likes
 * it more than its palettes on average, and each of its materials the profile likes more than its
 * materials on average (in the product's order).
 */
export function styleMatchParts(
  profile: TasteProfile,
  tags: ProductTags,
): { palette: PaletteId | null; materials: MaterialId[] } {
  const palette =
    tags.palette !== null &&
    profile.palettes[tags.palette] > paletteMean(profile)
      ? tags.palette
      : null
  const average = materialsMean(profile)
  const materials = tags.materials.filter(
    (material) => (profile.materials[material] ?? -Infinity) > average,
  )
  return { palette, materials }
}
