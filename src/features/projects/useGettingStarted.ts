import { useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTasteProfile } from '#/features/taste/useTasteProfile'
import {
  gettingStartedCounts,
  gettingStartedTicks,
  isGettingStartedShown,
  nextGettingStartedStep,
} from './gettingStarted'
import {
  GETTING_STARTED_QUERY_KEY,
  gettingStartedOf,
} from './gettingStartedRemote'
import type { GettingStartedFlags } from './gettingStartedRemote'
import type { SessionUser } from '#/features/account/session'
import type { StoredProject } from './repository'

/**
 * The "Getting started" list of the signed-in account: its ticks, from the taste profile, the
 * projects already read for the page (no plan is read again) and the account's flags. Shown once
 * all of that is known (the flags may have failed: the list shows without them), until it is
 * hidden or all five are done. Browser only.
 */
export function useGettingStarted(
  user: SessionUser,
  projects: ReadonlyArray<StoredProject> | undefined,
) {
  const queryClient = useQueryClient()
  const taste = useTasteProfile(user.id)
  const key = GETTING_STARTED_QUERY_KEY(user.id)
  const flags = useQuery({
    queryKey: key,
    queryFn: () => gettingStartedOf(user.id).get(),
    // A flag turned on in this page stays on, even when its write failed: nothing reads it again.
    staleTime: Infinity,
    retry: false,
  })
  const counts = useMemo(() => gettingStartedCounts(projects ?? []), [projects])
  const ticks = gettingStartedTicks({
    hasStyle: taste.taste !== null,
    ...counts,
    choseFromCatalogue: flags.data?.choseFromCatalogue ?? false,
  })
  const isKnown = projects !== undefined && !taste.isPending && !flags.isPending

  return {
    ticks,
    next: nextGettingStartedStep(ticks),
    isShown:
      isKnown && isGettingStartedShown(ticks, flags.data?.dismissed ?? false),
    /** Hides the list here at once, and for the account when the server can be told. */
    dismiss: () => {
      queryClient.setQueryData<GettingStartedFlags>(key, (before) => ({
        choseFromCatalogue: before?.choseFromCatalogue ?? false,
        dismissed: true,
      }))
      gettingStartedOf(user.id)
        .turnOn({ dismissed: true })
        .catch(() => {
          // Offline: hidden for this page; it comes back on the next visit, which may tell it.
        })
    },
  }
}
