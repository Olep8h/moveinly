// How well a product's tags suit a taste profile, from 0 to 1. The style counts most; a second
// style counts half; then the palette and the best of the materials. A product without a style
// tag has no score (it sorts after all tagged ones). The weights are a starting point (B7).
import type { MaterialId, PaletteId, StyleId } from './styles'
import type { TasteProfile } from './score'

export interface ProductTags {
  style: StyleId | null
  secondStyle: StyleId | null
  palette: PaletteId | null
  materials: MaterialId[]
}

export const TASTE_WEIGHTS = {
  style: 0.6,
  palette: 0.2,
  materials: 0.2,
} as const

export function tasteMatch(
  profile: TasteProfile,
  tags: ProductTags,
): number | null {
  if (tags.style === null) return null
  const second =
    tags.secondStyle === null ? 0 : profile.styles[tags.secondStyle] / 2
  const style = Math.min(1, profile.styles[tags.style] + second)
  const palette = tags.palette === null ? 0 : profile.palettes[tags.palette]
  const materials = Math.max(
    0,
    ...tags.materials.map((material) => profile.materials[material] ?? 0),
  )
  return (
    TASTE_WEIGHTS.style * style +
    TASTE_WEIGHTS.palette * palette +
    TASTE_WEIGHTS.materials * materials
  )
}
