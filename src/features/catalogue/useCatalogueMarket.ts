import { useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { catalogueQueryOptions } from './catalogueQuery'
import { catalogueMarketOf } from './marketRemote'
import { createSaveQueue } from './saveQueue'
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

  // One queue per account: saves go one after another, and only the latest one is shown.
  const saves = useMemo(() => {
    const key = CATALOGUE_MARKET_QUERY_KEY(ownerId ?? '')
    return createSaveQueue<MarketAnswer | null>(
      () => queryClient.getQueryData<MarketAnswer | null>(key) ?? null,
      (value) => queryClient.setQueryData(key, value),
    )
  }, [ownerId, queryClient])

  /** Stores the choice; rejects (and shows the market the account still has) when it was not stored. */
  const choose = async (market: CatalogueMarket): Promise<void> => {
    if (ownerId === null) return
    const key = CATALOGUE_MARKET_QUERY_KEY(ownerId)
    const visitorMarket =
      queryClient.getQueryData<MarketAnswer | null>(key)?.visitorMarket ?? 'cz'
    await saves.save({ market, visitorMarket }, async () => ({
      market: await catalogueMarketOf(ownerId).set(market),
      visitorMarket,
    }))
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
