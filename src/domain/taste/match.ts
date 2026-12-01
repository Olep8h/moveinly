// How well a product suits a taste profile, from 0 to 1: its palette and materials against the
// profile's (by rules from the shop's words), and a style part. A gap in a feed (no palette, no
// material the profile knows) gives the profile's mean, not 0, so no product sorts last for it.
// Until the B6 measurement the style part is the neutral 0.5 with weight 0; `style` and
// `secondStyle` are only the label shown to a person.
// See docs/superpowers/specs/2026-11-27-product-style-tags-design.md.
import type { MaterialId, PaletteId, StyleId } from './styles'
import type { TasteProfile } from './score'

export interface ProductTags {
  style: StyleId | null
  secondStyle: StyleId | null
  palette: PaletteId | null
  materials: MaterialId[]
}

export const TASTE_WEIGHTS = {
  style: 0,
  palette: 0.5,
  materials: 0.5,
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

export function tasteMatch(profile: TasteProfile, tags: ProductTags): number {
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
  return (
    TASTE_WEIGHTS.style * NEUTRAL_STYLE +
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
