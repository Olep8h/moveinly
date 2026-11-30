import { useQuery } from '@tanstack/react-query'
import { SESSION_QUERY_KEY, fetchSession } from './session'

/** Who is signed in (null: nobody, or not known yet) and whether it is still being asked. Asked once a minute at most. */
export function useSignedInState() {
  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSession,
    staleTime: 60_000,
  })
  return { user: session.data ?? null, isPending: session.isPending }
}

/** Who is signed in, for pages that only show it; null while unknown or when nobody is. */
export function useSignedInUser() {
  return useSignedInState().user
}
