// The words of the product view: how a variant of a group is named among the others, and what
// "Matches your style" matched. Seats and the mattress are written by `cardText.ts`.
import { materialName, paletteName } from '#/features/taste/names'
import { m } from '#/paraglide/messages'
import { sizeText } from './cardText'
import type { ProductDetailView, VariantView } from './productRemote'

const differ = (values: readonly (string | null)[]): boolean =>
  new Set(values).size > 1

/**
 * The variant's name among its group: its colour when the group's colours differ, else its size
 * when the sizes do, else its own name.
 */
export function variantLabel(
  variant: VariantView,
  all: readonly VariantView[],
): string {
  if (variant.colour !== null && differ(all.map((v) => v.colour)))
    return variant.colour
  const size = sizeText(variant)
  if (differ(all.map((v) => sizeText(v)))) return size
  return variant.name
}

/** "Matches your style · Warm, wood": the palette, then the materials that lifted the score. */
export function styleMatchText(
  match: NonNullable<ProductDetailView['styleMatch']>,
): string {
  const parts = [
    ...(match.palette === null ? [] : [paletteName(match.palette)]),
    ...match.materials.map(materialName),
  ]
  return parts.length === 0
    ? m.catalogue_matches_style()
    : `${m.catalogue_matches_style()} · ${parts.join(', ')}`
}
