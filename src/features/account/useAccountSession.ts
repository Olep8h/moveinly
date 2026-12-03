import { useQuery, useQueryClient } from '@tanstack/react-query'
import { resetAccountSync } from '#/features/projects/cloud/accountSync'
import { resetPushSession } from '#/features/projects/cloud/pushToAccount'
import { savePendingTaste } from '#/features/taste/pendingTaste'
import { tasteOf } from '#/features/taste/remote'
import { showSavedTaste } from '#/features/taste/tasteCache'
import { SESSION_QUERY_KEY, fetchSession, retrySession } from './session'

/** `sessionStorage`, or null where it is blocked. */
function sessionStorageOrNull(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/**
 * Who is signed in on the account page, and asking again once that changes (see `useSignOut`).
 * Every sign-in ends here, so here a quiz result taken signed out reaches the account, when the
 * result's own buttons led to it (`keepTaste`: `keep=taste` in the address; `pendingTaste`).
 * Any other sign-in forgets it.
 */
export function useAccountSession(keepTaste: boolean) {
  const queryClient = useQueryClient()

  /** Saves a claimed quiz result to the account, before anything goes on to `next`. */
  const savePendingTasteOf = async (userId: string, signal: AbortSignal) => {
    const storage = sessionStorageOrNull()
    if (!storage) return
    // A failed save, or one with no answer within 8 s (`savePendingTaste`), keeps the result for
    // this account and lets the page go on: the style page tries again and says so.
    const outcome = await savePendingTaste(
      storage,
      userId,
      keepTaste,
      (answers, stop) => tasteOf(userId).save(answers, stop),
      signal,
    )
    if (outcome.kind === 'saved')
      await showSavedTaste(queryClient, userId, outcome.taste)
  }

  // The same query as on every page (the account link shares it); `fetchSession` also finishes
  // a sign-in through Google.
  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSession,
    retry: retrySession,
  })
  const signedIn = session.data ?? null

  // A kept quiz result, once for each account signed in on this page (the query goes when nobody
  // watches it: `gcTime` 0), before the page shows the account or goes on to `next`.
  const claim = useQuery({
    queryKey: ['account-sign-in', signedIn?.id ?? null, keepTaste],
    enabled: signedIn !== null,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    // The signal is aborted when nobody waits any more (another account signed in on the page):
    // that save is called off and leaves the kept result as it was.
    queryFn: async ({ signal }) => {
      if (signedIn) await savePendingTasteOf(signedIn.id, signal)
      return true
    },
  })
  const isClaiming = signedIn !== null && claim.isPending

  /** Asks again who is signed in: after signing in or out. */
  const refresh = () => {
    // Whoever was signed in a moment ago is not who is now: nothing may go on in their name.
    resetAccountSync()
    resetPushSession()
    return queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY })
  }

  return {
    isPending: session.isPending || isClaiming,
    /** Who is signed in could not be checked, and no account is remembered: not "signed out". */
    isUnknown: session.isError && session.data === undefined,
    user: isClaiming ? null : signedIn,
    refresh,
  }
}
