import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { catalogueQueryOptions } from './catalogueQuery'
import { fetchCatalogueProduct } from './productRemote'
import { CatalogueUnavailable } from './remote'
import type { CatalogueUnavailableReason, CatalogueCardView } from './remote'

/**
 * One product for the product view, with the variants of its group. Showing another variant
 * keeps the one on screen until the new one has come (`isSwitching`); `card` is the product
 * shown, which is what "Choose" or "Put on a plan" takes, so while switching it is not offered.
 */
export function useProductView(ownerId: string, productId: string) {
  const query = useQuery({
    queryKey: ['catalogue-product', ownerId, productId],
    queryFn: ({ signal }) => fetchCatalogueProduct(ownerId, productId, signal),
    placeholderData: keepPreviousData,
    ...catalogueQueryOptions,
    // A product no longer there stays so; only a server that was not there may answer later.
    retry: (count, error) =>
      error instanceof CatalogueUnavailable &&
      error.reason === 'unavailable' &&
      count < 1,
  })
  const detail = query.data ?? null
  const card: CatalogueCardView | null = detail?.product ?? null
  const error: CatalogueUnavailableReason | null =
    query.error === null
      ? null
      : query.error instanceof CatalogueUnavailable
        ? query.error.reason
        : 'unavailable'
  return {
    detail: detail?.product ?? null,
    card,
    variants: detail?.variants ?? [],
    error,
    isPending: query.isPending,
    isSwitching: query.isPlaceholderData,
    retry: () => void query.refetch(),
  }
}
