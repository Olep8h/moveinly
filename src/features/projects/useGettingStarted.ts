import { useMemo } from 'react'
import { useTasteProfile } from '#/features/taste/useTasteProfile'
import {
  gettingStartedCounts,
  gettingStartedCountsWithOpen,
  gettingStartedPhase,
  gettingStartedTicks,
  isGettingStartedShown,
  nextGettingStartedStep,
} from './gettingStarted'
import { useGettingStartedFlags } from './useGettingStartedFlags'
import type { OpenProjectCounts } from './gettingStarted'
import type { SessionUser } from '#/features/account/session'
import type { StoredProject } from './repository'

/**
 * The "Getting started" list of the signed-in account: its ticks, from the taste profile, the
 * projects already read for the page (no plan is read again) and the account's flags. Shown once
 * all of that is known (not while the taste profile cannot be read; when the flags cannot be read, the last ones this browser heard stand in
 * for them), until it is hidden or all five are done. Browser only.
 */
export function useGettingStarted(
  user: SessionUser,
  projects: ReadonlyArray<StoredProject> | undefined,
  /** The project open in the editor, counted as it is now in place of its stored copy. */
  open?: OpenProjectCounts,
) {
  const taste = useTasteProfile(user.id)
  const flags = useGettingStartedFlags(user.id)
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
    choseFromCatalogue: flags.flags.choseFromCatalogue,
  })
  // A profile that could not be read is not "no profile": the list waits rather than tick wrong.
  const isKnown =
    projects !== undefined &&
    !taste.isPending &&
    taste.error === null &&
    !flags.isPending

  const phase = gettingStartedPhase({
    isKnown,
    isWanted: isGettingStartedShown(ticks, flags.flags.dismissed),
    isTasteUnreadable: taste.error !== null,
    // While the account is asked, `flags` are the ones this browser heard last.
    isDismissedSoFar: flags.flags.dismissed,
  })

  return {
    ticks,
    next: nextGettingStartedStep(ticks),
    /** A skeleton of its size, the list, or nothing (see `gettingStartedPhase`). */
    phase,
    isShown: phase === 'shown',
    /** Hides the list here at once, and for the account when the server can be told. */
    dismiss: flags.dismiss,
  }
}
