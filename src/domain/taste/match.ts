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
