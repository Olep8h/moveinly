import { useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTasteProfile } from '#/features/taste/useTasteProfile'
import {
  flagsToShow,
  gettingStartedCounts,
  gettingStartedCountsWithOpen,
  gettingStartedTicks,
  isGettingStartedShown,
  mergeFlags,
  nextGettingStartedStep,
} from './gettingStarted'
import {
  GETTING_STARTED_QUERY_KEY,
  gettingStartedOf,
} from './gettingStartedRemote'
import { browserLastKnownFlags } from './lastKnownFlags'
import type { OpenProjectCounts } from './gettingStarted'
import type { GettingStartedFlags } from './gettingStartedRemote'
import type { SessionUser } from '#/features/account/session'
import type { StoredProject } from './repository'

/**
 * The "Getting started" list of the signed-in account: its ticks, from the taste profile, the
 * projects already read for the page (no plan is read again) and the account's flags. Shown once
 * all of that is known (when the flags cannot be read, the last ones this browser heard stand in
 * for them), until it is hidden or all five are done. Browser only.
 */
export function useGettingStarted(
  user: SessionUser,
  projects: ReadonlyArray<StoredProject> | undefined,
  /** The project open in the editor, counted as it is now in place of its stored copy. */
  open?: OpenProjectCounts,
) {
  const queryClient = useQueryClient()
  const taste = useTasteProfile(user.id)
  const key = GETTING_STARTED_QUERY_KEY(user.id)
  const lastKnown = useMemo(() => browserLastKnownFlags(), [])
  const flags = useQuery({
    queryKey: key,
    queryFn: async () => {
      const answer = await gettingStartedOf(user.id).get()
      lastKnown.write(user.id, answer)
      // A flag turned on in this page while the read was on its way stays on.
      return mergeFlags(queryClient.getQueryData(key), answer)
    },
    // A flag turned on in this page stays on, even when its write failed: nothing reads it again.
    staleTime: Infinity,
    retry: false,
  })
  const known = useMemo(() => lastKnown.read(user.id), [lastKnown, user.id])
  const shown = flagsToShow(
    flags.data ? { status: 'ok', flags: flags.data } : { status: 'failed' },
    known,
  )
  const openId = open?.id
  const openItems = open?.itemCount ?? 0
  const openProducts = open?.productCount ?? 0
  const counts = useMemo(
    () =>
      openId === undefined
        ? gettingStartedCounts(projects ?? [])
        : gettingStartedCountsWithOpen(projects ?? [], {
            id: openId,
            itemCount: openItems,
            productCount: openProducts,
          }),
    [projects, openId, openItems, openProducts],
  )
  const ticks = gettingStartedTicks({
    hasStyle: taste.taste !== null,
    ...counts,
    choseFromCatalogue: shown.choseFromCatalogue,
  })
  const isKnown = projects !== undefined && !taste.isPending && !flags.isPending

  return {
    ticks,
    next: nextGettingStartedStep(ticks),
    isShown: isKnown && isGettingStartedShown(ticks, shown.dismissed),
    /** Hides the list here at once, and for the account when the server can be told. */
    dismiss: () => {
      void (async () => {
        // A read still on its way must not land over the hide.
        await queryClient.cancelQueries({ queryKey: key })
        queryClient.setQueryData<GettingStartedFlags>(key, (before) =>
          mergeFlags(before ?? shown, {
            dismissed: true,
            choseFromCatalogue: false,
          }),
        )
        try {
          const answer = await gettingStartedOf(user.id).turnOn({
            dismissed: true,
          })
          lastKnown.write(user.id, answer)
          queryClient.setQueryData<GettingStartedFlags>(key, (before) =>
            mergeFlags(before, answer),
          )
        } catch {
          // Offline: hidden for this page; it comes back on the next visit, which may tell it.
        }
      })()
    },
  }
}
