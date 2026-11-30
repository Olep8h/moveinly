import { useQuery, useQueryClient } from '@tanstack/react-query'
import { catalogueQueryOptions } from './catalogueQuery'
import { catalogueMarketOf } from './marketRemote'
import type { CatalogueMarket } from './catalogueQuery'

export const CATALOGUE_MARKET_QUERY_KEY = (ownerId: string) => [
  'catalogue-market',
  ownerId,
]

/**
 * The market the account chose (null: none yet, the server goes by the visitor's country), and
 * choosing one. A choice drops every catalogue result, since they were of the other market.
 */
export function useCatalogueMarket(ownerId: string | null) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: CATALOGUE_MARKET_QUERY_KEY(ownerId ?? ''),
    queryFn: () => {
      if (ownerId === null) return null
      return catalogueMarketOf(ownerId).get()
    },
    enabled: ownerId !== null,
    ...catalogueQueryOptions,
  })

  const choose = (market: CatalogueMarket): void => {
    if (ownerId === null) return
    const key = CATALOGUE_MARKET_QUERY_KEY(ownerId)
    const before = queryClient.getQueryData<CatalogueMarket | null>(key)
    queryClient.setQueryData(key, market)
    catalogueMarketOf(ownerId)
      .set(market)
      .then(
        (stored) => queryClient.setQueryData(key, stored),
        // Not stored: show the market the account still has.
        () => queryClient.setQueryData(key, before ?? null),
      )
      .finally(() => {
        void queryClient.invalidateQueries({ queryKey: ['catalogue'] })
      })
  }

  return { market: query.data ?? null, choose }
}
