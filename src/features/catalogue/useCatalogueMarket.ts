import { useQuery, useQueryClient } from '@tanstack/react-query'
import { catalogueQueryOptions } from './catalogueQuery'
import { catalogueMarketOf } from './marketRemote'
import type { CatalogueMarket } from './catalogueQuery'
import type { MarketAnswer } from './marketRemote'

export const CATALOGUE_MARKET_QUERY_KEY = (ownerId: string) => [
  'catalogue-market',
  ownerId,
]

/**
 * The market the account chose (null: none yet, the server goes by the visitor's country), the
 * visitor's market, and choosing one (the account page). A stored choice drops every catalogue
 * result, since they were of the other market: the catalogue asks again when it is opened.
 */
export function useCatalogueMarket(ownerId: string | null) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: CATALOGUE_MARKET_QUERY_KEY(ownerId ?? ''),
    queryFn: () => {
      if (ownerId === null) return null
      return catalogueMarketOf(ownerId).read()
    },
    enabled: ownerId !== null,
    ...catalogueQueryOptions,
  })

  /** Stores the choice; rejects (and shows the market the account still has) when it was not stored. */
  const choose = async (market: CatalogueMarket): Promise<void> => {
    if (ownerId === null) return
    const key = CATALOGUE_MARKET_QUERY_KEY(ownerId)
    const before = queryClient.getQueryData<MarketAnswer | null>(key) ?? null
    const visitorMarket = before?.visitorMarket ?? 'cz'
    queryClient.setQueryData<MarketAnswer>(key, { market, visitorMarket })
    try {
      const stored = await catalogueMarketOf(ownerId).set(market)
      queryClient.setQueryData<MarketAnswer>(key, {
        market: stored,
        visitorMarket,
      })
    } catch (error) {
      queryClient.setQueryData(key, before)
      throw error
    }
    queryClient.removeQueries({ queryKey: ['catalogue'] })
  }

  return {
    /** The account's choice; null when it chose none, or while it is not known. */
    market: query.data?.market ?? null,
    /** The market of the visitor's country; null while it is not known. */
    visitorMarket: query.data?.visitorMarket ?? null,
    isPending: query.isPending,
    isError: query.isError,
    choose,
  }
}
