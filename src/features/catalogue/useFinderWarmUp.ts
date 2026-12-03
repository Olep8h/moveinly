import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  SESSION_QUERY_KEY,
  fetchSession,
  retrySession,
} from '#/features/account/session'
import { tasteOf } from '#/features/taste/remote'
import { TASTE_QUERY_KEY } from '#/features/taste/tasteCache'
import { loadCatalogueFinder } from './finderModule'

/**
 * While "Find in catalogue" is on offer: the panel's chunk, who is signed in and their taste
 * profile are fetched ahead, so opening the panel asks only for the products (the search waits
 * for the profile, which waits for the session).
 */
export function useFinderWarmUp(isOffered: boolean) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!isOffered) return
    void loadCatalogueFinder().catch(() => undefined)
    void (async () => {
      const user = await queryClient.fetchQuery({
        queryKey: SESSION_QUERY_KEY,
        queryFn: fetchSession,
        retry: retrySession,
        staleTime: 60_000,
      })
      if (user === null) return
      await queryClient.prefetchQuery({
        queryKey: TASTE_QUERY_KEY(user.id),
        queryFn: () => tasteOf(user.id).get(),
        staleTime: 60_000,
      })
    })().catch(() => undefined)
  }, [isOffered, queryClient])
}
