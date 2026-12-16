import { useQuery } from '@tanstack/react-query'
import { AdminNotFoundError, fetchFunnel } from './remote'

/** The weekly funnel of the last 12 weeks, newest first. */
export function useFunnel() {
  const query = useQuery({
    queryKey: ['admin', 'funnel'],
    queryFn: ({ signal }) => fetchFunnel(signal),
    retry: (count, error) =>
      !(error instanceof AdminNotFoundError) && count < 1,
  })
  return {
    funnel: query.data,
    error: query.error,
    isNotOwner: query.error instanceof AdminNotFoundError,
    refetch: () => void query.refetch(),
  }
}
