import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AdminNotFoundError } from './remote'
import { fetchAiRequests } from './aiRequestsRemote'
import { fetchAttempts } from './aiAttemptsRemote'
import { accountOptionsOf } from './aiAttemptsView'

/**
 * The owner's log of attempts, of one account or of all, and the accounts to filter by (the
 * whole access list, under the requests' key, so a decision refreshes it too; a key of its own,
 * so the requests' filter "All" still asks the server and shows its own failure).
 */
export function useAiAttempts(owner: string | null) {
  const list = useQuery({
    queryKey: ['admin', 'ai-attempts', owner ?? ''],
    queryFn: ({ signal }) => fetchAttempts(owner, signal),
    // Another account keeps the page while its rows come; the rows show as loading.
    placeholderData: keepPreviousData,
    retry: (count, error) =>
      !(error instanceof AdminNotFoundError) && count < 1,
  })
  const accounts = useQuery({
    queryKey: ['admin', 'ai-requests', 'accounts'],
    queryFn: ({ signal }) => fetchAiRequests('all', signal),
    retry: (count, error) =>
      !(error instanceof AdminNotFoundError) && count < 1,
  })

  return {
    /** The attempts of this account; undefined while they come. */
    rows: list.isPlaceholderData ? undefined : list.data?.rows,
    limit: list.data?.limit ?? null,
    error: list.error,
    refetch: () => void list.refetch(),
    options: accountOptionsOf(accounts.data?.rows ?? [], owner),
  }
}
