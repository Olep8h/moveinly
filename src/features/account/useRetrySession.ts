import { useQueryClient } from '@tanstack/react-query'
import { SESSION_QUERY_KEY } from './session'

/**
 * "Try again" for a session that could not be checked: asks who is signed in once more, with
 * the page back on its skeleton while it waits (a reset, not a quiet refetch).
 */
export function useRetrySession() {
  const queryClient = useQueryClient()
  return () => void queryClient.resetQueries({ queryKey: SESSION_QUERY_KEY })
}
