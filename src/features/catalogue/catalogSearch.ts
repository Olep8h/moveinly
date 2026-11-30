// The page `/catalog` keeps what it shows in its address (kind, sort, filters), so a link can be
// shared and Back works. An address may have been typed or edited by hand: every value that is
// not one we would write falls back to its default, and nothing throws. Defaults are left out,
// so the address stays short; every key is still named (as undefined), because the root route
// passes the raw search on and an unchecked value of it would otherwise win.
import { z } from 'zod'
import { CATALOGUE_KINDS, MATERIAL_IDS, PALETTE_IDS } from '#/domain'
import { defaultSort } from './catalogueQuery'
import { INITIAL_CHOICE } from './finderChoice'
import type { MaterialId, PaletteId } from '#/domain'
import type { SearchSort } from '#/server/catalogue/search'
import type { FinderChoice } from './finderChoice'

export type CatalogueKind = (typeof CATALOGUE_KINDS)[number]

/** The kind the page opens with. */
export const DEFAULT_KIND: CatalogueKind = 'sofa'

/** The page's sorts: no "Best fit" (there is no place), no "Discounts" yet (spec, decision 6). */
export const PAGE_SORTS = ['taste', 'price-asc', 'price-desc'] as const
export type PageSort = (typeof PAGE_SORTS)[number]

export interface CatalogSearch {
  /** Undefined: `DEFAULT_KIND`. */
  kind?: CatalogueKind
  /** Undefined: the person's default (`defaultSort('page', …)`). */
  sort?: PageSort
  /** In the currency's smallest unit. */
  minPrice?: number
  maxPrice?: number
  palette?: PaletteId[]
  material?: MaterialId[]
  /** Only `false` is written: in stock only is the default. */
  inStock?: false
}

const price = z
  .int()
  .nonnegative()
  .max(1_000_000_000)
  .optional()
  .catch(undefined)

/** A list of known ids, each once; a single value is a list of one; anything else is empty. */
const idsOf = <const T extends readonly string[]>(ids: T) =>
  z
    .unknown()
    .transform((value): T[number][] | undefined => {
      const given: unknown[] = Array.isArray(value) ? value : [value]
      const known = ids.filter((id) => given.includes(id))
      return known.length === 0 ? undefined : known
    })
    .optional()

export const catalogSearchSchema = z
  .object({
    kind: z.enum(CATALOGUE_KINDS).optional().catch(undefined),
    sort: z.enum(PAGE_SORTS).optional().catch(undefined),
    minPrice: price,
    maxPrice: price,
    palette: idsOf(PALETTE_IDS),
    material: idsOf(MATERIAL_IDS),
    inStock: z.boolean().optional().catch(undefined),
  })
  .catch({})
  .transform((search): CatalogSearch => ({
    kind: search.kind === DEFAULT_KIND ? undefined : search.kind,
    sort: search.sort,
    minPrice: search.minPrice,
    maxPrice: search.maxPrice,
    // The list is in the order of the ids, so one choice is one address.
    palette: search.palette,
    material: search.material,
    inStock: search.inStock === false ? false : undefined,
  }))

export const kindOf = (search: CatalogSearch): CatalogueKind =>
  search.kind ?? DEFAULT_KIND

const isPageSort = (sort: SearchSort | null): sort is PageSort =>
  (PAGE_SORTS as readonly string[]).includes(sort ?? '')

/** The sort the page searches with: by taste only with a profile. */
export function pageSortOf(
  sort: PageSort | undefined,
  hasProfile: boolean,
): SearchSort {
  if (sort === undefined || (sort === 'taste' && !hasProfile))
    return defaultSort('page', hasProfile)
  return sort
}

/** The filters of the address, as the filter controls (shared with the panel) hold them. */
export function choiceOf(search: CatalogSearch): FinderChoice {
  return {
    sort: search.sort ?? INITIAL_CHOICE.sort,
    minPrice: search.minPrice,
    maxPrice: search.maxPrice,
    palettes: search.palette ?? [],
    materials: search.material ?? [],
    inStock: search.inStock ?? true,
  }
}

/** The address of a kind and a choice of filters; defaults are left out. */
export function searchOf(
  kind: CatalogueKind,
  choice: FinderChoice,
): CatalogSearch {
  return catalogSearchSchema.parse({
    kind,
    sort: isPageSort(choice.sort) ? choice.sort : undefined,
    minPrice: choice.minPrice,
    maxPrice: choice.maxPrice,
    palette: choice.palettes,
    material: choice.materials,
    inStock: choice.inStock,
  })
}
