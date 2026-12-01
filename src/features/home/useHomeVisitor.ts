import { useSyncExternalStore } from 'react'
import { rememberedAccount } from '#/features/account/rememberedAccount'
import { useSignedInState } from '#/features/account/useSignedInUser'
import { homeVisitorOf } from './visitor'

function subscribeToStorage(onChange: () => void) {
  window.addEventListener('storage', onChange)
  return () => window.removeEventListener('storage', onChange)
}

/** Whether this browser remembers a signed-in account. Never throws: blocked storage remembers none. */
function remembersAccount(): boolean {
  try {
    return rememberedAccount(window.localStorage) !== null
  } catch {
    return false
  }
}

/**
 * Who the home page's buttons are for (see `homeVisitorOf`), and the signed-in user. The
 * prerendered page cannot know: there, and in the first render in the browser, it is 'unknown'.
 */
export function useHomeVisitor() {
  const session = useSignedInState()
  const remembers = useSyncExternalStore(
    subscribeToStorage,
    remembersAccount,
    () => null,
  )
  return {
    visitor: homeVisitorOf({
      isPending: session.isPending,
      isSignedIn: session.user !== null,
      remembersAccount: remembers,
    }),
    user: session.user,
  }
}
