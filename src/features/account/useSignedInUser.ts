import { useQuery } from '@tanstack/react-query'
import { SESSION_QUERY_KEY, fetchSession, retrySession } from './session'

/**
 * Who is signed in (null: nobody, or not known yet) and whether it is still being asked.
 * `isUnknown`: the auth service could not be asked and this browser remembers no account, so it
 * is not known whether anyone is: not "signed out". Asked once a minute at most.
 */
export function useSignedInState() {
  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSession,
    retry: retrySession,
    staleTime: 60_000,
  })
  return {
    user: session.data ?? null,
    isPending: session.isPending,
    // A failure after an answer was known keeps that answer (the query keeps its data).
    isUnknown: session.isError && session.data === undefined,
  }
}

/** Who is signed in, for pages that only show it; null while unknown or when nobody is. */
export function useSignedInUser() {
  return useSignedInState().user
}
