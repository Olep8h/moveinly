import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { resetAccountSync } from '#/features/projects/cloud/accountSync'
import { resetPushSession } from '#/features/projects/cloud/pushToAccount'
import {
  SESSION_QUERY_KEY,
  completeRedirectSignIn,
  fetchSession,
  signOut,
} from './session'

/** Who is signed in on the account page, and the two ways that changes: someone signs in, or out. */
export function useAccountSession() {
  const queryClient = useQueryClient()
  /** The last sign-out did not reach the service: the user is still signed in, and is told so. */
  const [signOutFailed, setSignOutFailed] = useState(false)
  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    // Back from Google: the one-time token in the address becomes the session first.
    queryFn: async () => {
      await completeRedirectSignIn()
      return fetchSession()
    },
  })

  /** Asks again who is signed in: after signing in or out. */
  const refresh = () => {
    // Whoever was signed in a moment ago is not who is now: nothing may go on in their name.
    resetAccountSync()
    resetPushSession()
    return queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY })
  }

  return {
    isPending: session.isPending,
    user: session.data ?? null,
    refresh,
    signOutFailed,
    signOut: async () => {
      const failure = await signOut()
      setSignOutFailed(failure !== null)
      if (failure === null) await refresh()
    },
  }
}
