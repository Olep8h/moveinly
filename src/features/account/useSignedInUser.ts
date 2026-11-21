import { useQuery } from '@tanstack/react-query'
import { SESSION_QUERY_KEY, fetchSession } from './session'

/** Who is signed in, for pages that only show it; null while unknown or when nobody is. Asked once a minute at most. */
export function useSignedInUser() {
  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSession,
    staleTime: 60_000,
  })
  return session.data ?? null
}
