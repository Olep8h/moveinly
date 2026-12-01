// What the browser asks the catalogue (`POST /api/catalogue`): the filters a person set, the
// place's limits and which list (fitting or "does not fit"), as the request's body and as the
// query's key. Lists are sorted, so filters that differ only in order are one query, and the
// key never holds the cursor (pages of one query share it).
import type {
  MaterialId,
  MattressWidth,
  PaletteId,
  PlaceLimits,
  WidthBand,
} from '#/domain'
import type { SearchSort } from '#/server/catalogue/search'

export type CatalogueMarket = 'cz' | 'sk'

export interface CatalogueFilters {
  kinds: string[]
  sort: SearchSort
  /** In the currency's smallest unit. */
  minPrice?: number
  maxPrice?: number
  palettes: PaletteId[]
  materials: MaterialId[]
  inStock: boolean
  /** The kind's own filter (at most one is set): seats, a mattress width (mm), a width band. */
  minSeats?: number
  mattressWidth?: MattressWidth
  widthBand?: WidthBand
  /** Missing: the account's choice, else the visitor's country. */
  market?: CatalogueMarket
}

/** The JSON body of `POST /api/catalogue` (see `searchQuerySchema`). */
export interface CatalogueSearchBody {
  kinds: string[]
  sort: SearchSort
  place?: PlaceLimits
  outside?: true
  minPrice?: number
  maxPrice?: number
  palettes?: PaletteId[]
  materials?: MaterialId[]
  inStock: boolean
  minSeats?: number
  mattressWidth?: MattressWidth
  widthBand?: WidthBand
  market?: CatalogueMarket
  cursor?: string
}

const sorted = <T extends string>(list: readonly T[]): T[] => [...list].sort()

function placeOf(place: PlaceLimits): PlaceLimits {
  return {
    ...(place.maxWidth === undefined ? {} : { maxWidth: place.maxWidth }),
    ...(place.maxDepth === undefined ? {} : { maxDepth: place.maxDepth }),
    ...(place.maxHeight === undefined ? {} : { maxHeight: place.maxHeight }),
  }
}

/**
 * The search's body; empty lists and missing values are left out. `outside` (the "does not
 * fit" list) is sent only with a place: the server refuses it without one.
 */
export function searchBody(
  filters: CatalogueFilters,
  place: PlaceLimits | null,
  outside: boolean,
  cursor?: string,
): CatalogueSearchBody {
  const { minPrice, maxPrice, market, minSeats, mattressWidth, widthBand } =
    filters
  return {
    kinds: sorted(filters.kinds),
    sort: filters.sort,
    ...(place === null ? {} : { place: placeOf(place) }),
    ...(place !== null && outside ? { outside: true as const } : {}),
    ...(minPrice === undefined ? {} : { minPrice }),
    ...(maxPrice === undefined ? {} : { maxPrice }),
    ...(filters.palettes.length === 0
      ? {}
      : { palettes: sorted(filters.palettes) }),
    ...(filters.materials.length === 0
      ? {}
      : { materials: sorted(filters.materials) }),
    inStock: filters.inStock,
    ...(minSeats === undefined ? {} : { minSeats }),
    ...(mattressWidth === undefined ? {} : { mattressWidth }),
    ...(widthBand === undefined ? {} : { widthBand }),
    ...(market === undefined ? {} : { market }),
    ...(cursor === undefined ? {} : { cursor }),
  }
}

/** The sort a list opens with: by taste when there is a profile, else by fit (panel) or price (page). */
export function defaultSort(
  where: 'panel' | 'page',
  hasProfile: boolean,
): SearchSort {
  if (hasProfile) return 'taste'
  return where === 'panel' ? 'fit' : 'price-asc'
}

/** The query's key: one per account and set of filters, without the cursor. */
export function catalogueQueryKey(
  ownerId: string | null,
  filters: CatalogueFilters,
  place: PlaceLimits | null,
  outside: boolean,
) {
  return ['catalogue', ownerId, searchBody(filters, place, outside)] as const
}

/**
 * Freshness of the catalogue's queries (search and market). Feeds change once a night, and a
 * refetch of an infinite query asks for every page loaded, so a result stays ten minutes and a
 * window coming back into focus does not ask again. There is no `maxPages`: the search has no
 * way back (no previous cursor), so dropping the first pages would lose cards scrolled past.
 */
export const catalogueQueryOptions = {
  staleTime: 10 * 60_000,
  refetchOnWindowFocus: false,
} as const
