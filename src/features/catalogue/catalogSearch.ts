// The page `/catalog` keeps what it shows in its address (kind, sort, filters), so a link can be
// shared and Back works. An address may have been typed or edited by hand: every value that is
// not one we would write falls back to its default, and nothing throws. Defaults are left out,
// so the address stays short; every key is still named (as undefined), because the root route
// passes the raw search on and an unchecked value of it would otherwise win.
import { z } from 'zod'
import {
  CATALOGUE_KINDS,
  MATERIAL_IDS,
  PALETTE_IDS,
  PRODUCT_ID,
  WIDTH_BAND_IDS,
} from '#/domain'
import { defaultSort } from './catalogueQuery'
import { INITIAL_CHOICE } from './finderChoice'
import { kindChoiceFor } from './kindChoice'
import type { MaterialId, MattressWidth, PaletteId, WidthBand } from '#/domain'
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
  /** The kind's own filter (only the kind's, Review Focus 4): seats at least, */
  seats?: number
  /** a mattress width in cm, */
  mattress?: number
  /** or a wardrobe's width band. */
  wardrobe?: WidthBand
  /** The product whose view is open (a side sheet). */
  product?: string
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
    seats: z.int().optional().catch(undefined),
    mattress: z.int().optional().catch(undefined),
    wardrobe: z.enum(WIDTH_BAND_IDS).optional().catch(undefined),
    product: z.string().max(200).regex(PRODUCT_ID).optional().catch(undefined),
  })
  .catch({})
  .transform((search): CatalogSearch => {
    const kind = search.kind ?? DEFAULT_KIND
    // Only the kind's own filter, and only one of its values.
    const own = kindChoiceFor(
      {
        minSeats: search.seats,
        mattressWidth:
          search.mattress === undefined
            ? undefined
            : ((search.mattress * 10) as MattressWidth),
        widthBand: search.wardrobe,
      },
      kind,
    )
    return {
      kind: kind === DEFAULT_KIND ? undefined : kind,
      sort: search.sort,
      minPrice: search.minPrice,
      maxPrice: search.maxPrice,
      // The list is in the order of the ids, so one choice is one address.
      palette: search.palette,
      material: search.material,
      inStock: search.inStock === false ? false : undefined,
      seats: own.minSeats,
      mattress:
        own.mattressWidth === undefined ? undefined : own.mattressWidth / 10,
      wardrobe: own.widthBand,
      product: search.product,
    }
  })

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
    minSeats: search.seats,
    mattressWidth:
      search.mattress === undefined
        ? undefined
        : ((search.mattress * 10) as MattressWidth),
    widthBand: search.wardrobe,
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
    seats: choice.minSeats,
    mattress:
      choice.mattressWidth === undefined
        ? undefined
        : choice.mattressWidth / 10,
    wardrobe: choice.widthBand,
  })
}

/** The address with the product view open on `id`, or closed (undefined). */
export function withProduct(
  search: CatalogSearch,
  id: string | undefined,
): CatalogSearch {
  return { ...search, product: id }
}
