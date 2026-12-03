import { useEffect } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { noteReturned } from './returned'
import { browserAccount, track } from './track'

/** This tab's `sessionStorage`, or null where it is blocked. */
function tabStorage(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/**
 * The funnel's `returned`, on any page where someone is signed in: checked on every page the
 * tab shows (so a sign-in during the visit is counted too), sent once per tab session.
 */
export function useReturnedEvent() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  useEffect(() => {
    noteReturned(tabStorage(), browserAccount(), track)
  }, [pathname])
}
