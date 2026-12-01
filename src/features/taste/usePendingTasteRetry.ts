import { useQuery, useQueryClient } from '@tanstack/react-query'
import { isPendingTasteWaiting, retryPendingTaste } from './pendingTaste'
import { tasteOf } from './remote'
import { TASTE_QUERY_KEY } from './useTasteProfile'

/** `sessionStorage`, or null where it is blocked. */
function sessionStorageOrNull(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/**
 * A quiz result kept signed out and claimed for `userId`, whose save at the sign-in failed: it
 * is tried again at every check of who is signed in (`checkedAt` is that check's time). True
 * while it still waits, so the page can say the style is not saved yet. Browser only.
 */
export function usePendingTasteRetry(
  userId: string | null,
  checkedAt: number,
): boolean {
  const queryClient = useQueryClient()
  const retry = useQuery({
    queryKey: ['pending-taste', userId, checkedAt],
    enabled: userId !== null,
    queryFn: async ({ signal }) => {
      const storage = sessionStorageOrNull()
      if (
        userId === null ||
        !storage ||
        !isPendingTasteWaiting(storage, userId)
      )
        return 'none' as const
      const outcome = await retryPendingTaste(
        storage,
        userId,
        (answers, stop) => tasteOf(userId).save(answers, stop),
        signal,
      )
      if (outcome.kind === 'saved')
        queryClient.setQueryData(TASTE_QUERY_KEY(userId), outcome.taste)
      return outcome.kind
    },
    // Each check of the session is one try; nothing is asked again by itself.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  })
  return retry.data === 'failed'
}
