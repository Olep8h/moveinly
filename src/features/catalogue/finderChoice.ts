// What a person set in the panel (sort and filters), the chips that show it under the sort, and
// taking one of them away. Pure: the panel's hook holds the state.
import { paletteName, materialName } from '#/features/taste/names'
import { formatPrice } from '#/features/products/price'
import { m } from '#/paraglide/messages'
import type { MaterialId, PaletteId } from '#/domain'
import type { SearchSort } from '#/server/catalogue/search'
import { kindChipLabel, kindChoiceFor } from './kindChoice'
import type { CatalogueFilters } from './catalogueQuery'
import type { KindChoice } from './kindChoice'

export interface FinderChoice extends KindChoice {
  /** Null: the default for the person (`defaultSort`). */
  sort: SearchSort | null
  /** In the currency's smallest unit. */
  minPrice?: number
  maxPrice?: number
  palettes: PaletteId[]
  materials: MaterialId[]
  inStock: boolean
}

export const INITIAL_CHOICE: FinderChoice = {
  sort: null,
  palettes: [],
  materials: [],
  inStock: true,
}

export interface FilterChip {
  id: string
  label: string
  /** A default that is on (in stock only): shown quietly. */
  quiet?: boolean
}

/**
 * The search's filters for the kinds searched; `kind` (the stand-in's, or the page's) decides
 * which kind's own filter may be sent: a value set for another kind is left out.
 */
export function filtersOf(
  choice: FinderChoice,
  kinds: string[],
  sort: SearchSort,
  kind: string,
): CatalogueFilters {
  return {
    kinds,
    sort,
    ...(choice.minPrice === undefined ? {} : { minPrice: choice.minPrice }),
    ...(choice.maxPrice === undefined ? {} : { maxPrice: choice.maxPrice }),
    palettes: choice.palettes,
    materials: choice.materials,
    inStock: choice.inStock,
    ...kindChoiceFor(choice, kind),
  }
}

function priceLabel(
  choice: FinderChoice,
  currency: string,
  locale: string,
): string | null {
  const price = (minor: number) => formatPrice(minor, currency, locale)
  const { minPrice, maxPrice } = choice
  if (minPrice !== undefined && maxPrice !== undefined)
    return `${price(minPrice)} – ${price(maxPrice)}`
  if (minPrice !== undefined)
    return m.catalogue_chip_price_from({ price: price(minPrice) })
  if (maxPrice !== undefined)
    return m.catalogue_chip_price_to({ price: price(maxPrice) })
  return null
}

/** One chip per filter in use, in the order of the filter menu (the kind's own filter first). */
export function activeFilters(
  choice: FinderChoice,
  currency: string,
  locale: string,
  kind: string,
): FilterChip[] {
  const price = priceLabel(choice, currency, locale)
  const kindChip = kindChipLabel(choice, kind)
  return [
    ...(kindChip === null ? [] : [{ id: 'kind-filter', label: kindChip }]),
    ...(price === null ? [] : [{ id: 'price', label: price }]),
    ...choice.palettes.map((id) => ({
      id: `palette:${id}`,
      label: paletteName(id),
    })),
    ...choice.materials.map((id) => ({
      id: `material:${id}`,
      label: materialName(id),
    })),
    ...(choice.inStock
      ? [{ id: 'in-stock', label: m.catalogue_chip_in_stock(), quiet: true }]
      : []),
  ]
}

/** The choice without the filter of a chip. */
export function withoutFilter(choice: FinderChoice, id: string): FinderChoice {
  if (id === 'price') {
    const { minPrice: _min, maxPrice: _max, ...rest } = choice
    return rest
  }
  if (id === 'in-stock') return { ...choice, inStock: false }
  if (id === 'kind-filter') {
    const {
      minSeats: _seats,
      mattressWidth: _mattress,
      widthBand: _band,
      ...rest
    } = choice
    return rest
  }
  const [group, value] = id.split(':')
  if (group === 'palette')
    return { ...choice, palettes: choice.palettes.filter((p) => p !== value) }
  if (group === 'material')
    return { ...choice, materials: choice.materials.filter((x) => x !== value) }
  return choice
}

/** How many filters differ from the start (for "Filters · 2"); the kind's own one only if it is the kind's. */
export function changedFilterCount(choice: FinderChoice, kind: string): number {
  return (
    (kindChipLabel(choice, kind) === null ? 0 : 1) +
    (choice.minPrice === undefined && choice.maxPrice === undefined ? 0 : 1) +
    choice.palettes.length +
    choice.materials.length +
    (choice.inStock ? 0 : 1)
  )
}
